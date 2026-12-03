"""Shared helpers for the pojangmacha asset scripts (Blender 5.x, headless).

Geometry is accumulated into one bmesh per material ("batches") so every
exported .glb has few draw calls. All coordinates are Blender world space
(Z up, metres); the glTF exporter converts to Y up (three.js: x, z, -y).
"""
import math
import random

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector, noise


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------------------------------------------------------------- materials
def material(name, color, rough=0.6, metal=0.0, emit=None, emit_strength=0.0, alpha=1.0):
    """Principled material. three.js re-dresses materials by name, but the
    values here keep the .glb readable in any other viewer too."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:  # always-on node materials in newer Blender
        pass
    bsdf = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        bsdf = m.node_tree.nodes.new("ShaderNodeBsdfPrincipled")

    def put(key, value):
        if key in bsdf.inputs:
            bsdf.inputs[key].default_value = value

    put("Base Color", (*color, 1.0))
    put("Roughness", rough)
    put("Metallic", metal)
    put("Alpha", alpha)
    if emit is not None:
        put("Emission Color", (*emit, 1.0))
        put("Emission Strength", emit_strength)
    m.diffuse_color = (*color, alpha)
    return m


# ------------------------------------------------------------------ batches
class Batch:
    """material name -> bmesh accumulator."""

    def __init__(self, prefix):
        self.prefix = prefix
        self.bms = {}
        self.uv_mode = {}

    def bm(self, mat, uv="box", uv_scale=1.0):
        if mat not in self.bms:
            self.bms[mat] = bmesh.new()
            self.uv_mode[mat] = (uv, uv_scale)
        return self.bms[mat]

    def finalize(self, materials, smooth_angle=35.0):
        objs = []
        for name, bm in self.bms.items():
            mode, scale = self.uv_mode[name]
            if mode == "box":
                box_uv(bm, scale)
            bm.normal_update()
            mesh = bpy.data.meshes.new(f"{self.prefix}_{name}")
            bm.to_mesh(mesh)
            bm.free()
            for p in mesh.polygons:
                p.use_smooth = True
            try:
                mesh.set_sharp_from_angle(angle=math.radians(smooth_angle))
            except Exception:
                pass
            mesh.materials.append(materials[name])
            obj = bpy.data.objects.new(f"{self.prefix}_{name}", mesh)
            bpy.context.scene.collection.objects.link(obj)
            objs.append(obj)
        self.bms.clear()
        return objs


def box_uv(bm, scale=1.0):
    """World-space box projection: 1 UV unit == `scale` metres."""
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for loop in f.loops:
            co = loop.vert.co
            if ax == 0:
                u, v = co.y * (1 if n.x > 0 else -1), co.z
            elif ax == 1:
                u, v = co.x * (-1 if n.y > 0 else 1), co.z
            else:
                u, v = co.x, co.y
            loop[uv].uv = (u / scale, v / scale)


# --------------------------------------------------------------- primitives
def _mat(center, rot=(0, 0, 0), scale=(1, 1, 1)):
    S = Matrix.Diagonal((*scale, 1.0))
    return Matrix.Translation(Vector(center)) @ Euler(rot).to_matrix().to_4x4() @ S


def box(bm, center, size, rot=(0, 0, 0)):
    bmesh.ops.create_cube(bm, size=1.0, matrix=_mat(center, rot, size))


def box_minmax(bm, lo, hi):
    c = [(a + b) / 2 for a, b in zip(lo, hi)]
    s = [abs(b - a) for a, b in zip(lo, hi)]
    box(bm, c, s)


def _align_z(d):
    d = Vector(d).normalized()
    return d.to_track_quat("Z", "Y").to_matrix().to_4x4()


def cyl(bm, p0, p1, r0, r1=None, seg=12, caps=True):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    M = Matrix.Translation((p0 + p1) / 2) @ _align_z(d)
    bmesh.ops.create_cone(
        bm, cap_ends=caps, cap_tris=False, segments=seg,
        radius1=r0, radius2=r0 if r1 is None else r1, depth=d.length, matrix=M,
    )


def disc(bm, center, r, seg=24, rot=(0, 0, 0)):
    bmesh.ops.create_circle(bm, cap_ends=True, cap_tris=False, segments=seg,
                            radius=r, matrix=_mat(center, rot))


def sphere(bm, center, r, scale=(1, 1, 1), seg=14, rings=8, rot=(0, 0, 0)):
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r,
                              matrix=_mat(center, rot, scale))


def tube(bm, pts, r, sides=6, caps=False):
    """Swept circle along a polyline (parallel-transport frames)."""
    pts = [Vector(p) for p in pts]
    rings = []
    prev_n = None
    for i, p in enumerate(pts):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == len(pts) - 1:
            t = pts[-1] - pts[-2]
        else:
            t = (pts[i + 1] - pts[i - 1])
        t.normalize()
        if prev_n is None:
            a = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
            n = t.cross(a).normalized()
        else:
            n = (prev_n - t * prev_n.dot(t)).normalized()
        b = t.cross(n)
        prev_n = n
        rr = r(i / (len(pts) - 1)) if callable(r) else r
        ring = [bm.verts.new(p + (n * math.cos(a) + b * math.sin(a)) * rr)
                for a in (2 * math.pi * k / sides for k in range(sides))]
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((r0[k], r0[(k + 1) % sides], r1[(k + 1) % sides], r1[k]))
    if caps:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])


def catenary(p0, p1, sag, n=16):
    p0, p1 = Vector(p0), Vector(p1)
    return [p0.lerp(p1, i / n) - Vector((0, 0, sag * 4 * (i / n) * (1 - i / n)))
            for i in range(n + 1)]


def grid_surface(bm, nu, nv, fn, keep=None, uv_fn=None):
    """Parametric surface fn(u, v) -> Vector with u, v in [0, 1].
    keep(u, v) may drop cells (holes). uv_fn(u, v) -> custom UVs."""
    verts = [[bm.verts.new(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
    uv_layer = bm.loops.layers.uv.verify() if uv_fn else None
    for i in range(nu):
        for j in range(nv):
            uc, vc = (i + 0.5) / nu, (j + 0.5) / nv
            if keep and not keep(uc, vc):
                continue
            f = bm.faces.new((verts[i][j], verts[i + 1][j], verts[i + 1][j + 1], verts[i][j + 1]))
            if uv_layer:
                for loop, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                    loop[uv_layer].uv = uv_fn(a / nu, b / nv)
    return verts


def nz(x, y, z, seed=0.0):
    return noise.noise(Vector((x, y, z + seed * 13.37)))


def empty(name, loc):
    o = bpy.data.objects.new(name, None)
    o.location = loc
    bpy.context.scene.collection.objects.link(o)
    return o


def export_glb(path):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
    )


def rng(seed):
    return random.Random(seed)
