"""Shared Blender 5.3 utilities for deterministic glTF/GLB asset generation.

Coordinate convention:
- All builder helpers accept Three.js Y-up coordinates:
    +X = right, +Y = up, +Z = toward viewer (down the alley from the tent).
- Converted to Blender Z-up before creating objects:
    blender_x = tx
    blender_y = -tz
    blender_z = ty
- Exported with export_yup=True so Three.js loads exact (tx, ty, tz) positions.
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def to_b(x, y, z):
    """Convert Three.js (x, y, z) to Blender (x, -z, y)."""
    return (float(x), float(-z), float(y))


def rot_to_b(rx=0.0, ry=0.0, rz=0.0):
    """Convert Three.js Euler (rx, ry, rz) radians to Blender Euler."""
    # Three.js X->Blender X, Three.js Y->Blender Z, Three.js Z->Blender -Y
    return Euler((rx, -rz, ry), 'XYZ')


def make_pbr_mat(
    name,
    base_color=(0.5, 0.5, 0.5, 1.0),
    roughness=0.5,
    metallic=0.0,
    emission_color=None,
    emission_strength=0.0,
    alpha=1.0,
    coat_weight=0.0,
    coat_roughness=0.1,
    double_sided=False,
):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")

    if len(base_color) == 3:
        base_color = (base_color[0], base_color[1], base_color[2], 1.0)
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if alpha < 0.999:
        mat.blend_method = 'BLEND' if hasattr(mat, 'blend_method') else 'HASHED'

    if emission_color is not None and emission_strength > 0.0:
        if len(emission_color) == 3:
            emission_color = (emission_color[0], emission_color[1], emission_color[2], 1.0)
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = emission_color
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength

    if coat_weight > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        if "Coat Roughness" in bsdf.inputs:
            bsdf.inputs["Coat Roughness"].default_value = coat_roughness

    return mat


def assign_mat(obj, mat):
    if mat is None:
        return
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def set_smooth(obj, smooth=True):
    mesh = obj.data
    if hasattr(mesh, "polygons"):
        mesh.polygons.foreach_set("use_smooth", [smooth] * len(mesh.polygons))
        mesh.update()


def add_bevel(obj, width=0.008, segments=2):
    mod = obj.modifiers.new(name="Bevel", type='BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(30.0)
    return mod


def add_box(
    name,
    pos,
    size,
    mat=None,
    rot=(0.0, 0.0, 0.0),
    bevel=0.0,
    bevel_segments=2,
    smooth=False,
):
    """Create a box centered at Three.js pos=(x,y,z) with size=(sx,sy,sz)."""
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sz, sy), verts=bm.verts)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = to_b(*pos)
    obj.rotation_euler = rot_to_b(*rot)
    assign_mat(obj, mat)
    if bevel > 0.0:
        add_bevel(obj, width=bevel, segments=bevel_segments)
    set_smooth(obj, smooth)
    return obj


def add_cylinder(
    name,
    pos,
    radius_bottom,
    radius_top,
    height,
    segments=20,
    mat=None,
    rot=(0.0, 0.0, 0.0),
    cap_ends=True,
    smooth=True,
):
    """Create a vertical cylinder centered at Three.js pos=(x,y,z)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=False,
        segments=segments,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=height,
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = to_b(*pos)
    obj.rotation_euler = rot_to_b(*rot)
    assign_mat(obj, mat)
    set_smooth(obj, smooth)
    return obj


def add_pipe(name, p0, p1, radius, segments=12, mat=None, smooth=True):
    """Create a cylinder pipe connecting Three.js points p0 and p1."""
    v0 = Vector(to_b(*p0))
    v1 = Vector(to_b(*p1))
    diff = v1 - v0
    length = diff.length
    if length < 1e-5:
        return None
    mid = (v0 + v1) * 0.5

    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius,
        radius2=radius,
        depth=length,
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = mid
    quat = Vector((0.0, 0.0, 1.0)).rotation_difference(diff.normalized())
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = quat
    assign_mat(obj, mat)
    set_smooth(obj, smooth)
    return obj


def add_sphere(name, pos, radius, u_segs=20, v_segs=14, mat=None, scale=(1.0, 1.0, 1.0), smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=radius)
    bmesh.ops.scale(bm, vec=(scale[0], scale[2], scale[1]), verts=bm.verts)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = to_b(*pos)
    assign_mat(obj, mat)
    set_smooth(obj, smooth)
    return obj


def add_catenary_cable(name, p0, p1, sag, radius=0.008, steps=18, mat=None):
    """Create a sagging overhead cable between Three.js points p0 and p1."""
    v0 = Vector(to_b(*p0))
    v1 = Vector(to_b(*p1))
    pts = []
    for i in range(steps + 1):
        t = i / steps
        p = v0.lerp(v1, t)
        p.z -= sag * 4.0 * t * (1.0 - t)
        pts.append(p)

    curve_data = bpy.data.curves.new(name=name, type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = 2
    spline = curve_data.splines.new('POLY')
    spline.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        spline.points[i].co = (p.x, p.y, p.z, 1.0)

    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    assign_mat(obj, mat)
    return obj


def add_mesh_from_verts_faces(name, verts_three, faces, mat=None, smooth=True):
    """Build a mesh from Three.js-space vertices and face index tuples."""
    b_verts = [to_b(*v) for v in verts_three]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(b_verts, [], faces)
    mesh.update()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    assign_mat(obj, mat)
    set_smooth(obj, smooth)
    return obj


def export_glb(glb_path, expected_bounds=None):
    """Validate scene geometry and export to GLB (Y-up)."""
    bpy.context.view_layer.update()

    # Convert curves to mesh so bounding box and GLB export are exact
    for obj in list(bpy.context.scene.objects):
        if obj.type == 'CURVE':
            depsgraph = bpy.context.evaluated_depsgraph_get()
            eval_obj = obj.evaluated_get(depsgraph)
            mesh = bpy.data.meshes.new_from_object(eval_obj)
            new_obj = bpy.data.objects.new(obj.name + "_mesh", mesh)
            for m in obj.data.materials:
                new_obj.data.materials.append(m)
            bpy.context.collection.objects.link(new_obj)
            bpy.data.objects.remove(obj, do_unlink=True)

    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()

    min_v = [1e9, 1e9, 1e9]
    max_v = [-1e9, -1e9, -1e9]
    tri_count = 0
    obj_count = 0

    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH':
            continue
        obj_count += 1
        eval_obj = obj.evaluated_get(depsgraph)
        mesh = eval_obj.to_mesh()
        mesh.calc_loop_triangles()
        tri_count += len(mesh.loop_triangles)
        mw = obj.matrix_world
        for v in mesh.vertices:
            wb = mw @ v.co
            # Convert Blender world (x, y, z) back to Three.js (x, z, -y)
            tx, ty, tz = wb.x, wb.z, -wb.y
            min_v[0] = min(min_v[0], tx)
            min_v[1] = min(min_v[1], ty)
            min_v[2] = min(min_v[2], tz)
            max_v[0] = max(max_v[0], tx)
            max_v[1] = max(max_v[1], ty)
            max_v[2] = max(max_v[2], tz)
        eval_obj.to_mesh_clear()

    if obj_count == 0 or tri_count == 0:
        raise RuntimeError(f"Empty scene cannot be exported to {glb_path}")

    print(
        f"[EXPORT] {os.path.basename(glb_path)}: "
        f"{obj_count} meshes, {tri_count} tris, "
        f"bounds Three.js min=({min_v[0]:.2f}, {min_v[1]:.2f}, {min_v[2]:.2f}) "
        f"max=({max_v[0]:.2f}, {max_v[1]:.2f}, {max_v[2]:.2f})"
    )

    if expected_bounds is not None:
        exp_min, exp_max, tol = expected_bounds
        for axis, label in enumerate(("X", "Y", "Z")):
            if min_v[axis] < exp_min[axis] - tol or max_v[axis] > exp_max[axis] + tol:
                raise RuntimeError(
                    f"Bounds check failed on {label}: got [{min_v[axis]:.2f}, {max_v[axis]:.2f}], "
                    f"expected [{exp_min[axis]:.2f}, {exp_max[axis]:.2f}] +/- {tol}"
                )

    os.makedirs(os.path.dirname(os.path.abspath(glb_path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format='GLB',
        export_yup=True,
        export_materials='EXPORT',
        export_normals=True,
        export_apply=True,
    )
    size_kb = os.path.getsize(glb_path) / 1024.0
    print(f"[EXPORT] Wrote {glb_path} ({size_kb:.1f} KB)")
