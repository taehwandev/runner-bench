"""Blender mesh helpers. Coordinates use the consuming glTF axes, in metres."""
from pathlib import Path

import bpy
from mathutils import Vector


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def xyz(point):
    x, y, z = point
    return (x, -z, y)


def mat(name, rgb, rough=.65, metal=0, emission=0):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*rgb, 1)
    material.use_nodes = True
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Emission Color'].default_value = (*rgb, 1)
    shader.inputs['Emission Strength'].default_value = emission
    return material


def finish(obj, material, bevel=0, smooth=False):
    obj.data.materials.append(material)
    if bevel:
        mod = obj.modifiers.new('Rounded edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


def box(point, size, material, bevel=0, yaw=0):
    x, y, z = size
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz(point))
    obj = bpy.context.object
    obj.scale = (x, z, y)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.rotation_euler.z = yaw
    return finish(obj, material, bevel)


def mesh(name, points, faces, material, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata([xyz(p) for p in points], [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return finish(obj, material, smooth=smooth)


def rod(a, b, radius, material, sides=12, end_radius=None):
    first, last = Vector(xyz(a)), Vector(xyz(b))
    direction = last - first
    bpy.ops.mesh.primitive_cone_add(
        vertices=sides, radius1=radius, radius2=radius if end_radius is None else end_radius,
        depth=direction.length, location=(first + last) / 2,
    )
    obj = bpy.context.object
    obj.rotation_euler = direction.to_track_quat('Z', 'Y').to_euler()
    return finish(obj, material, smooth=True)


def ball(point, scale, material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, location=xyz(point))
    obj = bpy.context.object
    obj.scale = (scale[0], scale[2], scale[1])
    return finish(obj, material, smooth=True)


def ring(point, radius, thickness, material):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=28, minor_segments=8, major_radius=radius,
        minor_radius=thickness, location=xyz(point),
    )
    return finish(bpy.context.object, material, smooth=True)


def wire(points, radius, material):
    for a, b in zip(points, points[1:]):
        rod(a, b, radius, material, sides=6)


def anchor(name, point):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = xyz(point)


def export(name, expected_low, expected_high):
    """Bake bevels and combine each material into a single draw group."""
    groups = {}
    for obj in list(bpy.context.scene.objects):
        if obj.type == 'MESH':
            groups.setdefault(obj.data.materials[0].name, []).append(obj)
    triangles = 0
    low, high = [float("inf")] * 3, [-float("inf")] * 3
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for material, originals in groups.items():
        vertices, faces, normals = [], [], []
        for obj in originals:
            evaluated = obj.evaluated_get(depsgraph)
            data = evaluated.to_mesh()
            offset = len(vertices)
            vertices.extend(obj.matrix_world @ v.co for v in data.vertices)
            faces.extend([offset + index for index in p.vertices] for p in data.polygons)
            normals.extend(p.use_smooth for p in data.polygons)
            evaluated.to_mesh_clear()
        for point in vertices:
            gltf = (point.x, point.z, -point.y)
            for axis, value in enumerate(gltf):
                low[axis] = min(low[axis], value)
                high[axis] = max(high[axis], value)
        data = bpy.data.meshes.new(material)
        data.from_pydata(vertices, [], faces)
        data.update()
        data.materials.append(bpy.data.materials[material])
        for poly, smooth in zip(data.polygons, normals):
            poly.use_smooth = smooth
        triangles += sum(len(face) - 2 for face in faces)
        bpy.context.collection.objects.link(bpy.data.objects.new(material, data))
        for obj in originals:
            bpy.data.objects.remove(obj, do_unlink=True)
    assert triangles < 150_000, triangles
    for actual, expected in [(low, expected_low), (high, expected_high)]:
        assert all(abs(a - b) < .02 for a, b in zip(actual, expected)), (name, actual, expected)
    dest = Path(__file__).resolve().parent.parent / 'assets' / f'{name}.glb'
    bpy.ops.export_scene.gltf(filepath=str(dest), export_format='GLB', export_yup=True)
    dest.chmod(0o644)
    print(f'{dest.name}: {triangles} triangles across {len(groups)} materials, bounds {low} to {high}')
