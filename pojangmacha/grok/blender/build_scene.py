"""Rebuild the rainy-night pojangmacha and export models/scene.glb.

Contract: blender/asset-notes.md. Metres. glTF Y-up, alley toward -Z.
Run: blender -b --factory-startup --python blender/build_scene.py -- <root>
"""

import json
import math
import os
import struct
import sys

import bmesh
import bpy
from mathutils import Vector

FONT = "/System/Library/Fonts/Supplemental/AppleGothic.ttf"
TRI_MIN = 5000
TRI_MAX = 120000

# glTF anchors the viewer and tests share. Blender (x, y, z) = (gx, -gz, gy).
BULB_GLTF = (0.46, 1.66, -10.70)
STEAM_GLTF = (
    (-0.32, 1.05, -11.62),
    (0.12, 1.05, -11.62),
    (0.46, 1.05, -11.62),
)
LANTERN_GLTF = (-1.05, 2.05, -1.30)


def gltf_to_blender(point):
    gx, gy, gz = point
    return (gx, -gz, gy)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    return obj


def socket(node, *names):
    for name in names:
        found = node.inputs.get(name)
        if found is not None:
            return found
    return None


def make_material(name, base, rough=0.5, metal=0.0, emit=None, strength=0.0,
                  alpha=1.0, double=False, coat=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf is None:
        raise RuntimeError("Principled BSDF missing on %s" % name)
    color = socket(bsdf, "Base Color")
    color.default_value = (*base, 1.0)
    socket(bsdf, "Roughness").default_value = rough
    socket(bsdf, "Metallic").default_value = metal
    if emit is not None:
        emission = socket(bsdf, "Emission Color", "Emission")
        if emission is not None:
            emission.default_value = (*emit, 1.0)
        strength_sock = socket(bsdf, "Emission Strength")
        if strength_sock is not None:
            strength_sock.default_value = strength
    alpha_sock = socket(bsdf, "Alpha")
    if alpha < 1.0 and alpha_sock is not None:
        alpha_sock.default_value = alpha
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = "BLENDED"
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    if coat > 0:
        coat_sock = socket(bsdf, "Coat Weight", "Clearcoat")
        if coat_sock is not None:
            coat_sock.default_value = coat
    mat.use_backface_culling = not double
    return mat


def assign(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)
    return obj


def finish_mesh(obj, mat, smooth=False):
    assign(obj, mat)
    mesh = obj.data
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    mesh.update()
    return obj


def add_box(name, center, size, mat, smooth=False):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    activate(obj)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return finish_mesh(obj, mat, smooth)


def add_cylinder(name, center, radius, depth, mat, verts=16, rotation=(0, 0, 0), smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radius, depth=depth, location=center, rotation=rotation
    )
    obj = bpy.context.active_object
    obj.name = name
    return finish_mesh(obj, mat, smooth)


def add_sphere(name, center, radius, mat, segments=12, rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segments, ring_count=rings, radius=radius, location=center
    )
    obj = bpy.context.active_object
    obj.name = name
    return finish_mesh(obj, mat, smooth=True)


def add_torus(name, center, major, minor, mat, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major,
        minor_radius=minor,
        major_segments=18,
        minor_segments=6,
        location=center,
        rotation=rotation,
    )
    obj = bpy.context.active_object
    obj.name = name
    return finish_mesh(obj, mat, smooth=True)


def grid_mesh(name, rows, mat, outward):
    cols = len(rows[0])
    verts = [point for row in rows for point in row]
    faces = []
    width = cols
    for j in range(len(rows) - 1):
        for i in range(cols - 1):
            a = j * width + i
            b = a + 1
            c = a + width
            d = c + 1
            faces.append((a, b, d, c))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    link(obj)
    finish_mesh(obj, mat, smooth=True)
    orient(obj, outward)
    return obj


def orient(obj, desired):
    obj.data.calc_loop_triangles()
    normal = Vector((0.0, 0.0, 0.0))
    for poly in obj.data.polygons:
        normal += poly.normal
    if normal.dot(Vector(desired)) < 0:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()


def noise(x, y):
    ix = math.floor(x)
    iy = math.floor(y)
    fx = x - ix
    fy = y - iy
    sx = fx * fx * (3 - 2 * fx)
    sy = fy * fy * (3 - 2 * fy)

    def cell(px, py):
        n = (px * 374761393 + py * 668265263 + 1013904223) & 0xFFFFFFFF
        n = (n ^ (n >> 13)) * 1274126177 & 0xFFFFFFFF
        n = (n ^ (n >> 16)) & 0xFFFFFFFF
        return n / 4294967295.0

    return (
        cell(ix, iy) * (1 - sx) * (1 - sy)
        + cell(ix + 1, iy) * sx * (1 - sy)
        + cell(ix, iy + 1) * (1 - sx) * sy
        + cell(ix + 1, iy + 1) * sx * sy
    )


def lerp(a, b, t):
    return a + (b - a) * t


def roof_z(u, y):
    ridge = 1.0 - abs(u - 0.5) * 2.0
    along = (y - 9.08) / 3.34
    sag = math.sin(max(0.0, min(1.0, along)) * math.pi) * 0.05
    wrinkle = (noise(u * 7.0, y * 1.4) - 0.5) * 0.04
    return 1.84 + ridge * 0.36 - sag + wrinkle


def build_materials():
    return {
        "ground": make_material("Ground", (0.012, 0.014, 0.018), rough=0.48, metal=0.04),
        "wall": make_material("Wall", (0.045, 0.048, 0.055), rough=0.86),
        "trim": make_material("Trim", (0.03, 0.032, 0.036), rough=0.7),
        "tarp": make_material("TarpOuter", (0.72, 0.24, 0.05), rough=0.58, coat=0.25),
        "glow": make_material("TarpInner", (0.85, 0.32, 0.07), rough=0.7,
                              emit=(0.9, 0.32, 0.05), strength=0.45),
        "filament": make_material("Filament", (1.0, 0.85, 0.55), rough=0.3,
                                  emit=(1.0, 0.78, 0.4), strength=30.0),
        "glass": make_material("BulbGlass", (1.0, 0.92, 0.75), rough=0.08, alpha=0.18, double=True),
        "metal": make_material("Metal", (0.62, 0.64, 0.66), rough=0.32, metal=1.0),
        "pot": make_material("Pot", (0.55, 0.56, 0.58), rough=0.38, metal=0.9),
        "red": make_material("BrothRed", (0.45, 0.05, 0.02), rough=0.25,
                             emit=(0.85, 0.12, 0.02), strength=0.7),
        "brown": make_material("BrothBrown", (0.28, 0.12, 0.04), rough=0.3,
                               emit=(0.45, 0.16, 0.04), strength=0.45),
        "pale": make_material("BrothPale", (0.62, 0.52, 0.32), rough=0.28,
                              emit=(0.55, 0.38, 0.14), strength=0.3),
        "plastic": make_material("Plastic", (0.75, 0.82, 0.78), rough=0.12, alpha=0.22, double=True),
        "neon": make_material("Neon", (1.0, 0.25, 0.38), rough=0.35,
                              emit=(1.0, 0.16, 0.32), strength=8.0),
        "warm": make_material("WindowWarm", (1.0, 0.62, 0.28), rough=0.2,
                              emit=(1.0, 0.55, 0.18), strength=3.2),
        "cool": make_material("WindowCool", (0.45, 0.62, 0.85), rough=0.15,
                              emit=(0.35, 0.55, 0.9), strength=1.6),
        "dark": make_material("WindowDark", (0.01, 0.012, 0.016), rough=0.2),
        "wood": make_material("Wood", (0.22, 0.12, 0.06), rough=0.78),
        "stool_red": make_material("StoolRed", (0.72, 0.08, 0.07), rough=0.32),
        "stool_blue": make_material("StoolBlue", (0.08, 0.18, 0.48), rough=0.32),
        "stool_ivory": make_material("StoolIvory", (0.72, 0.66, 0.54), rough=0.4),
        "pole": make_material("Pole", (0.08, 0.08, 0.09), rough=0.45, metal=0.6),
        "food": make_material("Food", (0.78, 0.62, 0.38), rough=0.55),
        "bottle": make_material("Bottle", (0.12, 0.38, 0.18), rough=0.15, alpha=0.55, double=True),
        "paper": make_material("Paper", (0.12, 0.1, 0.08), rough=0.9),
        "bike": make_material("Bike", (0.1, 0.1, 0.11), rough=0.4, metal=0.7),
        "crate": make_material("Crate", (0.28, 0.16, 0.08), rough=0.8),
        "bag": make_material("Bag", (0.015, 0.016, 0.018), rough=0.7),
        "puddle": make_material("Puddle", (0.02, 0.025, 0.03), rough=0.08, metal=0.15),
        "pipe": make_material("Pipe", (0.12, 0.13, 0.14), rough=0.4, metal=0.8),
        "onion": make_material("Onion", (0.15, 0.42, 0.12), rough=0.6),
    }


def build_ground(mats):
    cols, rows = 28, 70
    x0, x1 = -2.3, 2.3
    y0, y1 = -2.4, 14.4
    points = []
    for j in range(rows):
        row = []
        v = j / (rows - 1)
        for i in range(cols):
            u = i / (cols - 1)
            x = lerp(x0, x1, u)
            y = lerp(y0, y1, v)
            z = (noise(x * 1.7, y * 1.7) - 0.5) * 0.012
            row.append((x, y, z))
        points.append(row)
    return grid_mesh("Alley_Ground", points, mats["ground"], (0, 0, 1))


def build_shell(mats):
    add_box("Alley_Wall_L", (-1.52, 6.0, 3.35), (0.32, 16.6, 6.7), mats["wall"])
    add_box("Alley_Wall_R", (1.52, 6.0, 3.35), (0.32, 16.6, 6.7), mats["wall"])
    add_box("Alley_Wall_Back", (0.0, 14.15, 3.35), (3.36, 0.28, 6.7), mats["wall"])
    for index, y0 in enumerate((-1.2, 3.2, 7.4)):
        add_box(
            "Eave_L_%d" % index,
            (-0.98, y0 + 1.6, 3.42),
            (0.55, 3.1, 0.08),
            mats["trim"],
        )
        add_box(
            "Eave_R_%d" % index,
            (0.98, y0 + 1.6, 3.42),
            (0.55, 3.1, 0.08),
            mats["trim"],
        )
    add_cylinder("Downpipe", (-1.28, 4.4, 1.7), 0.035, 3.4, mats["pipe"], verts=8)
    add_box("MeterBox", (-1.22, 1.8, 1.35), (0.08, 0.42, 0.55), mats["trim"])
    add_box("AC_Body", (-1.18, 5.6, 2.75), (0.22, 0.7, 0.42), mats["trim"])
    add_cylinder(
        "AC_Fan", (-1.04, 5.6, 2.75), 0.16, 0.04, mats["pole"],
        verts=12, rotation=(0, math.pi / 2, 0),
    )


WINDOWS = (
    ("L", 1.5, 2.35, 0.78, 1.05, "warm"),
    ("L", 3.6, 4.55, 0.62, 0.78, "cool"),
    ("L", 6.4, 2.5, 0.9, 1.15, "dark"),
    ("L", 8.8, 4.7, 0.55, 0.62, "warm"),
    ("R", 0.8, 4.4, 0.7, 0.85, "cool"),
    ("R", 2.8, 2.3, 0.85, 1.1, "warm"),
    ("R", 5.2, 4.65, 0.5, 0.7, "dark"),
    ("R", 7.6, 2.55, 0.95, 1.2, "warm"),
    ("R", 10.2, 4.5, 0.6, 0.7, "cool"),
)


def build_windows(mats):
    kind_mat = {"warm": mats["warm"], "cool": mats["cool"], "dark": mats["dark"]}
    for index, (side, y, z, width, height, kind) in enumerate(WINDOWS):
        sign = -1 if side == "L" else 1
        x = sign * 1.30
        add_box("WindowFrame_%d" % index, (x, y, z), (0.05, width + 0.08, height + 0.08), mats["trim"])
        add_box("Window_%d" % index, (sign * 1.26, y, z), (0.02, width, height), kind_mat[kind])


def cable(name, points, radius, mat):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 2
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for point, co in zip(spline.points, points):
        point.co = (co[0], co[1], co[2], 1.0)
    obj = bpy.data.objects.new(name, curve)
    link(obj)
    activate(obj)
    bpy.ops.object.convert(target="MESH")
    mesh_obj = bpy.context.active_object
    mesh_obj.name = name
    return finish_mesh(mesh_obj, mat, smooth=True)


def build_wires(mats):
    for index, y in enumerate((0.4, 2.6, 5.1, 7.7)):
        points = []
        for step in range(9):
            u = step / 8
            x = lerp(-1.28, 1.28, u)
            z = 5.85 - 0.42 * math.sin(u * math.pi) + 0.08 * math.sin(index * 2.1)
            points.append((x, y, z))
        cable("Wire_%d" % index, points, 0.008, mats["pole"])


def build_tent(mats):
    cols, depth = 22, 16
    roof = []
    inner = []
    for j in range(depth):
        v = j / (depth - 1)
        y = lerp(9.08, 12.42, v)
        roof_row = []
        inner_row = []
        for i in range(cols):
            u = i / (cols - 1)
            x = lerp(-1.14, 1.14, u)
            z = roof_z(u, y)
            roof_row.append((x, y, z))
            inner_row.append((x * 0.985, y, z - 0.03))
        roof.append(roof_row)
        inner.append(inner_row)
    grid_mesh("Tent_Roof", roof, mats["tarp"], (0, 0, 1))
    grid_mesh("Tent_Roof_Inner", inner, mats["glow"], (0, 0, -1))

    def side(name, sign, outward, material, inset, z_bottom):
        rows = []
        for j in range(10):
            v = j / 9
            row = []
            for i in range(18):
                u = i / 17
                y = lerp(9.1, 12.4, u)
                z_top = roof_z(0.0 if sign < 0 else 1.0, y) - 0.02
                z = lerp(z_top, z_bottom, v)
                x = sign * (1.14 - inset) + (noise(y * 2.2, z * 3.0) - 0.5) * 0.025
                row.append((x, y, z))
            rows.append(row)
        return grid_mesh(name, rows, material, outward)

    side("Tent_Side_L", -1, (-1, 0, 0), mats["tarp"], 0.0, 0.98)
    side("Tent_Side_L_Inner", -1, (1, 0, 0), mats["glow"], 0.03, 1.02)
    side("Tent_Side_R", 1, (1, 0, 0), mats["tarp"], 0.0, 0.98)
    side("Tent_Side_R_Inner", 1, (-1, 0, 0), mats["glow"], 0.03, 1.02)

    back = []
    back_inner = []
    for j in range(12):
        v = j / 11
        brow = []
        ibrow = []
        for i in range(18):
            u = i / 17
            x = lerp(-1.12, 1.12, u)
            z_top = roof_z(u, 12.4)
            z = lerp(z_top, 0.15, v)
            brow.append((x, 12.42, z))
            ibrow.append((x, 12.36, z))
        back.append(brow)
        back_inner.append(ibrow)
    grid_mesh("Tent_Back", back, mats["tarp"], (0, 1, 0))
    grid_mesh("Tent_Back_Inner", back_inner, mats["glow"], (0, -1, 0))

    valance = []
    for j in range(4):
        v = j / 3
        row = []
        for i in range(20):
            u = i / 19
            x = lerp(-1.16, 1.16, u)
            z_top = roof_z(u, 9.08)
            dip = 0.045 * math.sin(u * math.pi * 4.0)
            z = lerp(z_top, z_top - 0.34 - dip, v)
            row.append((x, 9.02 - v * 0.02, z))
        valance.append(row)
    grid_mesh("Tent_Valance", valance, mats["tarp"], (0, -1, 0))

    corners = ((-1.02, 9.22), (1.02, 9.22), (-1.02, 12.28), (1.02, 12.28))
    for index, (x, y) in enumerate(corners):
        add_cylinder("Tent_Pole_%d" % index, (x, y, 0.95), 0.028, 1.9, mats["pole"], verts=8)
        add_sphere("Tent_Joint_%d" % index, (x, y, 1.88), 0.04, mats["pole"], segments=8, rings=6)
    add_cylinder(
        "Tent_Ridge", (0.0, 10.75, 2.18), 0.02, 3.15, mats["pole"],
        verts=8, rotation=(math.pi / 2, 0, 0),
    )
    for index, y in enumerate((9.3, 12.2)):
        add_cylinder(
            "Tent_Rafter_%d" % index, (0.0, y, 2.02), 0.015, 2.0, mats["pole"],
            verts=6, rotation=(0, math.pi / 2, 0),
        )


def build_curtain(mats):
    x = -0.95
    index = 0
    while x < 0.95:
        add_box(
            "Curtain_%d" % index,
            (x, 9.12, 1.15),
            (0.09, 0.008, 0.95),
            mats["plastic"],
        )
        x += 0.2
        index += 1


def build_counter(mats):
    add_box("Counter_Body", (0.05, 11.68, 0.38), (1.7, 0.52, 0.76), mats["wood"])
    add_box("Counter_Top", (0.05, 11.66, 0.78), (1.78, 0.58, 0.04), mats["metal"])
    add_box("Menu_Board", (-0.78, 11.95, 1.28), (0.06, 0.42, 0.62), mats["paper"])


POTS = (
    ("Pot_0", -0.32, "red", 0.115, 0.16),
    ("Pot_1", 0.12, "brown", 0.145, 0.18),
    ("Pot_2", 0.46, "pale", 0.1, 0.14),
)


def build_pots(mats):
    broth = {"red": mats["red"], "brown": mats["brown"], "pale": mats["pale"]}
    for name, x, kind, radius, depth in POTS:
        y = 11.62
        add_cylinder("Burner_%s" % name, (x, y, 0.84), radius * 0.85, 0.06, mats["pole"], verts=12)
        add_cylinder(name, (x, y, 0.84 + depth * 0.55), radius, depth, mats["pot"], verts=16)
        add_cylinder(
            "Broth_%s" % name, (x, y, 0.84 + depth * 0.92), radius * 0.82, 0.02, broth[kind], verts=16
        )
        add_torus("Rim_%s" % name, (x, y, 0.84 + depth), radius, 0.012, mats["pot"], rotation=(0, 0, 0))
    add_cylinder("Lid", (0.52, 11.48, 0.98), 0.09, 0.015, mats["pot"], verts=14, rotation=(0.5, 0.2, 0.4))
    add_sphere("LidKnob", (0.52, 11.48, 1.0), 0.018, mats["pot"], segments=8, rings=6)
    for index, ox in enumerate((-0.05, 0.0, 0.06)):
        add_sphere(
            "Oden_%d" % index, (0.12 + ox, 11.62, 1.02), 0.028, mats["food"], segments=8, rings=6
        )
    add_cylinder("Soju", (0.78, 11.48, 0.96), 0.035, 0.22, mats["bottle"], verts=10)
    add_cylinder("SojuNeck", (0.78, 11.48, 1.1), 0.016, 0.06, mats["bottle"], verts=8)
    add_cylinder("Glass", (-0.62, 11.45, 0.86), 0.022, 0.07, mats["glass"], verts=8)
    for index in range(3):
        add_cylinder(
            "Bowl_%d" % index, (-0.55, 11.72, 0.84 + index * 0.025), 0.055, 0.02, mats["pot"], verts=12
        )
    add_box("Board", (0.78, 11.78, 0.82), (0.22, 0.14, 0.015), mats["wood"])
    add_cylinder("Scallion_0", (0.74, 11.8, 0.85), 0.006, 0.16, mats["onion"], verts=5, rotation=(0.2, 0, 1.2))
    add_cylinder("Scallion_1", (0.8, 11.76, 0.85), 0.006, 0.14, mats["onion"], verts=5, rotation=(0.3, 0, 0.6))


STOOLS = (
    ("Stool_0", (-0.62, 10.25), "stool_red"),
    ("Stool_1", (0.28, 10.55), "stool_blue"),
    ("Stool_2", (0.78, 10.15), "stool_ivory"),
)


def build_stools(mats):
    for name, (x, y), mat_name in STOOLS:
        add_cylinder(name, (x, y, 0.46), 0.16, 0.035, mats[mat_name], verts=14)
        for leg in range(4):
            angle = leg * math.pi / 2 + 0.4
            lx = x + math.cos(angle) * 0.11
            ly = y + math.sin(angle) * 0.11
            add_cylinder("%s_Leg_%d" % (name, leg), (lx, ly, 0.22), 0.012, 0.44, mats["pole"], verts=6)
        add_torus("%s_Ring" % name, (x, y, 0.12), 0.12, 0.008, mats["pole"])


def add_text(name, body, location, rotation, size, mat, extrude=0.008):
    curve = bpy.data.curves.new(name, "FONT")
    curve.body = body
    curve.font = bpy.data.fonts.load(FONT, check_existing=True)
    curve.size = size
    curve.extrude = extrude
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.resolution_u = 2
    obj = bpy.data.objects.new(name, curve)
    obj.location = location
    obj.rotation_euler = rotation
    link(obj)
    activate(obj)
    bpy.ops.object.convert(target="MESH")
    mesh_obj = bpy.context.active_object
    mesh_obj.name = name
    return finish_mesh(mesh_obj, mat, smooth=False)


def build_signs(mats):
    add_text(
        "Sign_Valance", "포장마차", (0.0, 8.84, 1.78),
        (math.pi / 2, 0.0, 0.0), 0.16, mats["paper"],
    )
    lines = ("오뎅", "떡볶이", "순대", "라면")
    for index, line in enumerate(lines):
        add_text(
            "Sign_Menu_%d" % index,
            line,
            (-0.72, 11.92, 1.48 - index * 0.12),
            (math.pi / 2, 0.0, 0.0),
            0.055,
            mats["warm"],
        )
    add_box("Neon_Back", (1.28, 8.15, 2.15), (0.04, 0.16, 0.55), mats["trim"])
    add_text(
        "Sign_Neon", "포차", (1.24, 8.15, 2.15),
        (math.pi / 2, 0.0, math.pi / 2), 0.1, mats["neon"],
    )


def build_bulb(mats):
    x, y, z = gltf_to_blender(BULB_GLTF)
    add_cylinder("Bulb_Cord", (x, y, (z + 2.16) / 2), 0.004, 2.16 - z, mats["pole"], verts=6)
    add_cylinder("Bulb_Socket", (x, y, z + 0.07), 0.028, 0.06, mats["pole"], verts=10)
    add_sphere("Bulb_Glass", (x, y, z), 0.055, mats["glass"], segments=14, rings=10)
    add_sphere("Bulb_Filament", (x, y, z - 0.005), 0.012, mats["filament"], segments=8, rings=6)
    empty("Anchor_Bulb", BULB_GLTF)


def empty(name, gltf_point):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.08
    obj.location = gltf_to_blender(gltf_point)
    return link(obj)


def build_puddles(mats):
    specs = (
        (0.08, 2.15, 0.48, 0.85),
        (-0.18, 4.5, 0.36, 0.62),
        (0.12, 6.7, 0.55, 1.05),
        (0.02, 8.45, 0.42, 0.7),
    )
    for index, (x, y, rx, ry) in enumerate(specs):
        bpy.ops.mesh.primitive_circle_add(
            vertices=28, radius=1.0, fill_type="NGON", location=(x, y, 0.018)
        )
        obj = bpy.context.active_object
        obj.name = "Puddle_%d" % index
        obj.scale = (rx, ry, 1.0)
        activate(obj)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        for vert in bm.verts:
            if abs(vert.co.x) + abs(vert.co.y) < 1e-4:
                continue
            warp = 0.94 + (noise(vert.co.x * 2.2 + index, vert.co.y * 2.2) - 0.5) * 0.16
            vert.co.x *= warp
            vert.co.y *= warp
        bm.to_mesh(obj.data)
        bm.free()
        finish_mesh(obj, mats["puddle"], smooth=False)


def build_props(mats):
    add_box("Crate_0", (-0.85, 12.9, 0.18), (0.42, 0.36, 0.36), mats["crate"])
    add_box("Crate_1", (-0.8, 12.85, 0.5), (0.3, 0.28, 0.24), mats["wood"])
    add_cylinder("Gas", (0.85, 13.05, 0.32), 0.16, 0.64, mats["pole"], verts=12)
    add_sphere("Bag_0", (1.05, 3.3, 0.16), 0.16, mats["bag"], segments=8, rings=6)
    add_sphere("Bag_1", (1.12, 3.55, 0.12), 0.12, mats["bag"], segments=8, rings=6)
    bpy.context.view_layer.objects["Bag_0"].scale = (1.1, 0.85, 0.75)
    add_torus("Manhole", (0.05, 1.55, 0.012), 0.28, 0.018, mats["pipe"], rotation=(0, 0, 0))
    add_box("Poster_0", (-1.32, 2.4, 1.7), (0.02, 0.46, 0.7), mats["stool_red"])
    add_box("Poster_1", (1.32, 6.5, 1.85), (0.02, 0.4, 0.55), mats["stool_blue"])
    add_box("Lantern", (-1.05, 1.3, 2.05), (0.1, 0.16, 0.22), mats["warm"])
    empty("Anchor_Lantern", LANTERN_GLTF)
    for index, point in enumerate(STEAM_GLTF):
        empty("Anchor_Steam_%d" % index, point)
    bike_y = 2.35
    add_torus("Bike_Front", (0.95, bike_y - 0.28, 0.32), 0.3, 0.02, mats["bike"], rotation=(0, math.pi / 2, 0.15))
    add_torus("Bike_Rear", (0.95, bike_y + 0.28, 0.32), 0.3, 0.02, mats["bike"], rotation=(0, math.pi / 2, 0.15))
    add_cylinder(
        "Bike_Frame", (0.95, bike_y, 0.48), 0.015, 0.7, mats["bike"],
        verts=6, rotation=(math.pi / 2, 0.15, 0),
    )


def world_bounds(obj):
    corners = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    low = Vector((min(p.x for p in corners), min(p.y for p in corners), min(p.z for p in corners)))
    high = Vector((max(p.x for p in corners), max(p.y for p in corners), max(p.z for p in corners)))
    return low, high


def triangle_count():
    total = 0
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            obj.data.calc_loop_triangles()
            total += len(obj.data.loop_triangles)
    return total


def assert_contract():
    bpy.context.view_layer.update()
    ground = bpy.data.objects["Alley_Ground"]
    low, high = world_bounds(ground)
    if high.z > 0.05 or low.z < -0.05:
        raise RuntimeError("ground not on z=0: %s %s" % (low, high))
    if (high.y - low.y) < 16.0 or (high.x - low.x) < 4.0:
        raise RuntimeError("alley floor out of bounds %s %s" % (low, high))
    pole = bpy.data.objects["Tent_Pole_0"]
    plow, _phigh = world_bounds(pole)
    if abs(plow.z) > 0.03:
        raise RuntimeError("tent pole does not meet the ground: %s" % plow.z)
    roof_high = world_bounds(bpy.data.objects["Tent_Roof"])[1]
    if roof_high.z > 2.4 or roof_high.z < 1.9:
        raise RuntimeError("tent peak out of range: %s" % roof_high.z)
    for name, expected in (
        ("Anchor_Bulb", BULB_GLTF),
        ("Anchor_Lantern", LANTERN_GLTF),
        *(( "Anchor_Steam_%d" % i, point) for i, point in enumerate(STEAM_GLTF)),
    ):
        loc = bpy.data.objects[name].location
        got = (loc.x, loc.z, -loc.y)
        for axis in range(3):
            if abs(got[axis] - expected[axis]) > 0.02:
                raise RuntimeError("%s at %s, expected %s" % (name, got, expected))
    count = triangle_count()
    print("TRIANGLES", count)
    if count < TRI_MIN or count > TRI_MAX:
        raise RuntimeError("triangle budget %s not in %s-%s" % (count, TRI_MIN, TRI_MAX))
    return count


def read_glb_json(path):
    data = open(path, "rb").read()
    length, kind = struct.unpack_from("<I4s", data, 12)
    if kind != b"JSON":
        raise RuntimeError("glb chunk is %s" % kind)
    return json.loads(data[20:20 + length])


def assert_export(path):
    gltf = read_glb_json(path)
    names = [node.get("name", "") for node in gltf.get("nodes", [])]
    for required in ("Anchor_Bulb", "Puddle_0", "Tent_Roof", "Sign_Valance"):
        if required not in names:
            raise RuntimeError("export missing %s" % required)
    nodes = {node.get("name"): node for node in gltf["nodes"]}
    bulb = nodes["Anchor_Bulb"]
    translation = bulb.get("translation")
    if translation is None:
        raise RuntimeError("bulb anchor has no translation: %s" % bulb)
    expected = BULB_GLTF
    for axis in range(3):
        if abs(translation[axis] - expected[axis]) > 0.05:
            raise RuntimeError("exported bulb %s != %s" % (translation, expected))
    print("EXPORT_OK", path, "bulb", [round(v, 3) for v in translation])


def export_scene(root):
    out_dir = os.path.join(root, "models")
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, "scene.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_materials="EXPORT",
        use_selection=False,
    )
    assert_export(path)
    return path


def project_root():
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1:]
        if args:
            return os.path.abspath(args[0])
    return os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


def main():
    reset_scene()
    mats = build_materials()
    build_ground(mats)
    build_shell(mats)
    build_windows(mats)
    build_wires(mats)
    build_tent(mats)
    build_curtain(mats)
    build_counter(mats)
    build_pots(mats)
    build_stools(mats)
    build_signs(mats)
    build_bulb(mats)
    build_puddles(mats)
    build_props(mats)
    assert_contract()
    path = export_scene(project_root())
    print("WROTE", path)


if __name__ == "__main__":
    main()
