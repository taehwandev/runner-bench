"""Narrow back alley: ground, building walls, windows, pipes, wires, props.

Run: blender --background --python blender/build_alley.py
Out: assets/alley.glb

Blender frame: alley runs along +Y toward the dead end (tent near y=0..2.4),
camera side is -Y. Walls face the alley at x = +-HALF_W.
"""
import math
import os
import sys

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402
from lib import Batch, box, box_minmax, catenary, cyl, disc, sphere, tube  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "assets", "alley.glb")

HALF_W = 1.8
Y_NEAR, Y_END = -32.0, 3.4
R = lib.rng(20261203)

lib.reset_scene()

M = {
    "ground": lib.material("ground", (0.05, 0.05, 0.055), 0.45),
    "curb": lib.material("curb", (0.22, 0.21, 0.2), 0.8),
    "brick": lib.material("brick", (0.32, 0.14, 0.1), 0.85),
    "brick_dark": lib.material("brick_dark", (0.2, 0.12, 0.1), 0.85),
    "plaster": lib.material("plaster", (0.45, 0.42, 0.36), 0.9),
    "plaster_green": lib.material("plaster_green", (0.28, 0.36, 0.32), 0.9),
    "tile": lib.material("tile", (0.6, 0.58, 0.52), 0.4),
    "trim": lib.material("trim", (0.12, 0.12, 0.12), 0.7),
    "metal": lib.material("metal", (0.35, 0.36, 0.37), 0.45, 0.8),
    "metal_dark": lib.material("metal_dark", (0.08, 0.08, 0.09), 0.5, 0.7),
    "rust": lib.material("rust", (0.25, 0.12, 0.07), 0.8, 0.3),
    "gas_pipe": lib.material("gas_pipe", (0.85, 0.65, 0.05), 0.4),
    "pvc": lib.material("pvc", (0.55, 0.55, 0.52), 0.5),
    "door_blue": lib.material("door_blue", (0.08, 0.2, 0.32), 0.5, 0.3),
    "door_green": lib.material("door_green", (0.12, 0.26, 0.18), 0.5, 0.3),
    "ac": lib.material("ac", (0.68, 0.68, 0.64), 0.55),
    "glass_dark": lib.material("glass_dark", (0.02, 0.025, 0.03), 0.08),
    "win_warm": lib.material("win_warm", (1.0, 0.6, 0.3), 0.3, emit=(1.0, 0.55, 0.25), emit_strength=2.0),
    "win_cool": lib.material("win_cool", (0.5, 0.7, 1.0), 0.3, emit=(0.45, 0.65, 1.0), emit_strength=1.5),
    "lamp_cool": lib.material("lamp_cool", (0.8, 0.95, 1.0), 0.3, emit=(0.75, 0.92, 1.0), emit_strength=6.0),
    "lamp_warm": lib.material("lamp_warm", (1.0, 0.75, 0.45), 0.3, emit=(1.0, 0.7, 0.4), emit_strength=6.0),
    "sign_noraebang": lib.material("sign_noraebang", (1, 0.2, 0.7), 0.3, emit=(1, 0.2, 0.7), emit_strength=4.0),
    "sign_hof": lib.material("sign_hof", (0.2, 0.9, 1.0), 0.3, emit=(0.2, 0.9, 1.0), emit_strength=4.0),
    "wire": lib.material("wire", (0.02, 0.02, 0.02), 0.6),
    "concrete_pole": lib.material("concrete_pole", (0.42, 0.41, 0.39), 0.85),
    "rubber_red": lib.material("rubber_red", (0.55, 0.06, 0.04), 0.35),
    "crate_green": lib.material("crate_green", (0.05, 0.3, 0.12), 0.45),
    "crate_yellow": lib.material("crate_yellow", (0.75, 0.55, 0.05), 0.45),
    "trash_bag": lib.material("trash_bag", (0.03, 0.03, 0.035), 0.25),
    "trash_bag_white": lib.material("trash_bag_white", (0.55, 0.55, 0.5), 0.3),
    "barrel_blue": lib.material("barrel_blue", (0.05, 0.18, 0.5), 0.4),
    "cardboard": lib.material("cardboard", (0.36, 0.25, 0.14), 0.9),
    "styrofoam": lib.material("styrofoam", (0.75, 0.75, 0.72), 0.8),
    "plant": lib.material("plant", (0.06, 0.18, 0.06), 0.7),
}

B = Batch("alley")


# ------------------------------------------------------------------ ground
def ground():
    g = B.bm("ground", uv="keep")
    # one quad grid, UV = normalised alley coordinates (three.js uses them for
    # the puddle mask, so keep in sync with js/config.js GROUND).
    lib.grid_surface(
        g, 8, 64,
        lambda u, v: lib.Vector((-HALF_W + u * 2 * HALF_W, Y_NEAR + v * (Y_END - Y_NEAR), 0.0)),
        uv_fn=lambda u, v: (u, v),
    )
    c = B.bm("curb")
    for s in (-1, 1):
        box_minmax(c, (s * HALF_W - 0.22 * s, Y_NEAR, 0.0), (s * (HALF_W + 0.3), Y_END, 0.07))
    # drain grates down the middle + a manhole
    m = B.bm("metal_dark")
    for y in (-26.5, -15.0, -6.6):
        box(m, (0.0, y, 0.004), (0.5, 0.9, 0.012))
        for k in range(9):
            box(m, (-0.22 + k * 0.055, y, 0.012), (0.02, 0.86, 0.012))
    disc(m, (0.55, -10.5, 0.006), 0.36, seg=32)


# ---------------------------------------------------------------- buildings
LEFT = [  # (y0, y1, height, material, setback)
    (-32, -23.5, 9.5, "brick", 0.05),
    (-23.5, -15.5, 7.2, "plaster", 0.0),
    (-15.5, -7.0, 11.0, "tile", 0.12),
    (-7.0, 3.4, 8.4, "brick_dark", 0.0),
]
RIGHT = [
    (-32, -25.0, 7.5, "plaster_green", 0.0),
    (-25.0, -16.5, 10.5, "brick", 0.1),
    (-16.5, -8.5, 8.0, "plaster", 0.0),
    (-8.5, 3.4, 9.6, "brick", 0.06),
]


def window(side, x_face, y, z, w, h, lit, grille):
    """Window on a wall whose inner face is at x_face, facing -side."""
    inward = -side
    fr = B.bm("trim")
    t = 0.07
    cx = x_face + inward * 0.03
    box(fr, (cx, y, z + h / 2 + t / 2), (0.08, w + 2 * t, t))
    box(fr, (cx, y, z - h / 2 - t / 2), (0.14, w + 2 * t, t))  # sill
    box(fr, (cx, y - w / 2 - t / 2, z), (0.08, t, h))
    box(fr, (cx, y + w / 2 + t / 2, z), (0.08, t, h))
    box(fr, (cx, y, z), (0.06, 0.035, h))  # mullion
    glass = B.bm(lit)
    box(glass, (x_face + inward * 0.005, y, z), (0.01, w, h))
    if grille:
        g = B.bm("metal_dark")
        n = int(w / 0.12)
        gx = x_face + inward * 0.13
        for k in range(n + 1):
            yy = y - w / 2 + k * w / n
            cyl(g, (gx, yy, z - h / 2 - 0.05), (gx, yy, z + h / 2 + 0.05), 0.008, seg=5, caps=False)
        for zz in (z - h / 2 - 0.04, z + h / 2 + 0.04, z):
            box(g, (gx, y, zz), (0.015, w + 0.04, 0.02))
        for yy in (y - w / 2, y + w / 2):
            box(g, (x_face + inward * 0.065, yy, z), (0.13, 0.02, 0.02))


def ac_unit(side, x_face, y, z):
    inward = -side
    a = B.bm("ac")
    box(a, (x_face + inward * 0.22, y, z), (0.34, 0.78, 0.58))
    d = B.bm("metal_dark")
    fx = x_face + inward * 0.395
    disc(d, (fx, y + 0.08, z), 0.21, seg=28, rot=(0, math.pi / 2, 0))
    for rr in (0.08, 0.15):
        tube(d, [(fx + inward * 0.006, y + 0.08 + rr * math.cos(a_), z + rr * math.sin(a_))
                 for a_ in (2 * math.pi * k / 20 for k in range(21))], 0.006, sides=4)
    m = B.bm("metal")
    for yy in (y - 0.3, y + 0.3):
        box(m, (x_face + inward * 0.2, yy, z - 0.32), (0.42, 0.04, 0.04))
        cyl(m, (x_face, yy, z - 0.6), (x_face + inward * 0.4, yy, z - 0.32), 0.015, seg=5)
    # condensate hose dripping down the wall
    p = B.bm("pvc")
    tube(p, [(x_face + inward * 0.06, y - 0.32, z - 0.25), (x_face + inward * 0.05, y - 0.36, z - 0.6),
             (x_face + inward * 0.04, y - 0.36, 0.35)], 0.012, sides=5)


def door(side, x_face, y, mat, width=0.95, height=2.05):
    inward = -side
    box(B.bm("trim"), (x_face + inward * 0.02, y, height / 2 + 0.05), (0.06, width + 0.16, height + 0.12))
    box(B.bm(mat), (x_face + inward * 0.05, y, height / 2 + 0.04), (0.04, width, height))
    cyl(B.bm("metal"), (x_face + inward * 0.08, y + side * 0.35, 1.0),
        (x_face + inward * 0.12, y + side * 0.35, 1.0), 0.02, seg=8)
    # step
    box(B.bm("curb"), (x_face + inward * 0.2, y, 0.06), (0.4, width + 0.3, 0.12))


def building(side, y0, y1, h, mat, setback, seed):
    r = lib.rng(seed)
    x_face = side * (HALF_W + setback)
    w = B.bm(mat, uv="box", uv_scale=1.0)
    box_minmax(w, (x_face, y0, 0.0), (x_face + side * 3.0, y1, h))
    # parapet + floor band
    t = B.bm("trim")
    box_minmax(t, (x_face - side * 0.06, y0, h - 0.18), (x_face + side * 0.1, y1, h))
    box_minmax(B.bm("curb"), (x_face - side * 0.04, y0, 3.15), (x_face + side * 0.02, y1, 3.3))
    span = y1 - y0
    n = max(1, int(span / 3.0))
    for k in range(n):
        y = y0 + (k + 0.5) * span / n + r.uniform(-0.3, 0.3)
        # ground floor: door or barred window
        if r.random() < 0.35:
            door(side, x_face, y, r.choice(["door_blue", "door_green", "metal"]))
        else:
            lit = "win_warm" if r.random() < 0.2 else "glass_dark"
            window(side, x_face, y, 1.75, 1.1, 0.8, lit, grille=True)
        # upper floors
        z = 4.4
        while z + 1.0 < h - 0.3:
            roll = r.random()
            lit = "win_warm" if roll < 0.28 else ("win_cool" if roll < 0.4 else "glass_dark")
            window(side, x_face, y + r.uniform(-0.2, 0.2), z, r.choice([0.9, 1.2, 1.4]), 1.05, lit,
                   grille=r.random() < 0.5)
            if r.random() < 0.35 and z < 6:
                ac_unit(side, x_face, y + 1.05, z - 0.95)
            z += 2.9
    # downpipe at one end
    p = B.bm("pvc")
    px = x_face - side * 0.08
    py = y0 + 0.25
    cyl(p, (px, py, 0.1), (px, py, h - 0.1), 0.045, seg=10)
    for zz in (1.0, 3.0, 5.0, 7.0):
        if zz < h:
            box(B.bm("metal"), (px + side * 0.04, py, zz), (0.1, 0.1, 0.03))


def gas_line(side, y0, y1, z, risers):
    """Yellow LPG/city-gas pipe along the wall, very typical of Korean alleys."""
    x = side * (HALF_W - 0.06)
    g = B.bm("gas_pipe")
    cyl(g, (x, y0, z), (x, y1, z), 0.022, seg=8)
    for y, zb in risers:
        cyl(g, (x, y, zb), (x, y, z), 0.018, seg=8)
        box(B.bm("metal"), (x - side * 0.02, y, zb - 0.12), (0.12, 0.2, 0.24))  # meter
        box(B.bm("glass_dark"), (x - side * 0.085, y, zb - 0.1), (0.01, 0.11, 0.08))
    for y in [y0 + k * 1.2 for k in range(int((y1 - y0) / 1.2) + 1)]:
        box(B.bm("metal"), (x + side * 0.03, y, z), (0.07, 0.03, 0.05))


def wires():
    wb = B.bm("wire")
    pole = (1.55, -13.8)
    pole_top = 8.6
    # utility pole + crossarm + transformer
    cyl(B.bm("concrete_pole"), (pole[0], pole[1], 0), (pole[0], pole[1], 9.2), 0.17, 0.12, seg=16)
    box(B.bm("metal"), (pole[0] - 0.2, pole[1], pole_top), (0.12, 1.5, 0.1))
    cyl(B.bm("metal"), (pole[0] - 0.42, pole[1] + 0.25, 6.6), (pole[0] - 0.42, pole[1] + 0.25, 7.5), 0.2, seg=14)
    cyl(B.bm("metal_dark"), (pole[0] - 0.42, pole[1] + 0.25, 7.5), (pole[0] - 0.42, pole[1] + 0.25, 7.56), 0.21, seg=14)
    for k in range(3):
        box(B.bm("metal"), (pole[0], pole[1], 2.2 + k * 0.45), (0.25, 0.04, 0.04))  # step bolts
    # bundles running along the alley from the pole
    anchors_far = [(-1.75, -30.5, 6.8), (1.75, -29.0, 6.2), (-1.75, -22.0, 6.0)]
    anchors_near = [(-1.75, 2.8, 6.4), (1.75, 1.0, 7.0), (-1.75, -3.0, 5.8), (1.75, -6.0, 6.6)]
    for k, a in enumerate(anchors_far + anchors_near):
        for j in range(3):
            top = (pole[0] - 0.2, pole[1] - 0.6 + j * 0.6, pole_top + 0.05)
            tube(wb, catenary(top, (a[0], a[1] + j * 0.08, a[2] - j * 0.1), 0.5 + 0.25 * j + 0.1 * k, n=20),
                 0.009, sides=4)
    # crossing service drops between the walls
    r = lib.rng(77)
    y = -30.0
    while y < 2.5:
        y += r.uniform(1.2, 3.0)
        z0, z1 = r.uniform(4.2, 7.2), r.uniform(4.2, 7.2)
        dy = r.uniform(-1.5, 1.5)
        tube(wb, catenary((-HALF_W + 0.02, y, z0), (HALF_W - 0.02, y + dy, z1), r.uniform(0.15, 0.6), n=16),
             0.008, sides=4)
        if r.random() < 0.4:
            tube(wb, catenary((-HALF_W + 0.02, y + 0.1, z0 - 0.15), (HALF_W - 0.02, y + dy + 0.2, z1 - 0.1),
                              r.uniform(0.3, 0.7), n=16), 0.007, sides=4)


def lamps_and_signs():
    # cool fluorescent wall lamp (left) and warm door lamp (right)
    box(B.bm("metal_dark"), (-HALF_W + 0.1, -9.0, 3.05), (0.2, 0.7, 0.1))
    box(B.bm("lamp_cool"), (-HALF_W + 0.12, -9.0, 2.99), (0.12, 0.62, 0.04))
    lib.empty("light_lamp_cool", (-HALF_W + 0.35, -9.0, 2.9))

    box(B.bm("metal_dark"), (HALF_W - 0.12, -19.6, 2.6), (0.18, 0.22, 0.14))
    sphere(B.bm("lamp_warm"), (HALF_W - 0.16, -19.6, 2.5), 0.07)
    lib.empty("light_lamp_warm", (HALF_W - 0.4, -19.6, 2.45))

    # vertical karaoke lightbox sticking out of the right wall
    sx, sy = HALF_W - 0.45, -5.6
    box(B.bm("metal_dark"), (sx, sy, 3.9), (0.62, 0.2, 1.7))
    sign_face(B.bm("sign_noraebang", uv="keep"), sx, sy, 3.9, 0.52, 1.56, 0.105)
    for zz in (3.3, 4.5):
        cyl(B.bm("metal"), (HALF_W, sy, zz), (sx + 0.3, sy, zz), 0.02, seg=6)
    lib.empty("light_sign_noraebang", (sx - 0.2, sy - 0.6, 3.9))

    # small horizontal beer-hall sign on the left wall
    hx, hy = -HALF_W + 0.3, -20.8
    box(B.bm("metal_dark"), (hx, hy, 3.55), (0.18, 1.1, 0.5))
    sign_face(B.bm("sign_hof", uv="keep"), hx, hy, 3.55, 1.0, 0.42, 0.095, axis="x")
    lib.empty("light_sign_hof", (hx + 0.6, hy, 3.4))


def sign_face(bm, cx, cy, cz, w, h, off, axis="y"):
    """Two lit faces with 0..1 UVs (three.js paints the lettering)."""
    for s in (-1, 1):
        def fn(u, v, s=s):
            if axis == "y":  # faces +-y, width along x
                return lib.Vector((cx + (u - 0.5) * w * -s, cy + s * off, cz + (v - 0.5) * h))
            return lib.Vector((cx + s * off, cy + (u - 0.5) * w * s, cz + (v - 0.5) * h))
        lib.grid_surface(bm, 1, 1, fn, uv_fn=lambda u, v: (u, v))


def props():
    r = lib.rng(4242)
    # red rubber basins, crates, trash bags, barrel, boxes, styrofoam planter
    def basin(x, y, s=1.0):
        rb = B.bm("rubber_red")
        cyl(rb, (x, y, 0.0), (x, y, 0.26 * s), 0.25 * s, 0.33 * s, seg=20)
        tube(rb, [(x + 0.34 * s * math.cos(a), y + 0.34 * s * math.sin(a), 0.26 * s)
                  for a in (2 * math.pi * k / 24 for k in range(25))], 0.02 * s, sides=5)

    def crates(x, y, n, mat):
        c = B.bm(mat)
        for k in range(n):
            z = k * 0.3
            rot = r.uniform(-0.08, 0.08)
            box(c, (x, y, z + 0.02), (0.5, 0.38, 0.04), (0, 0, rot))
            for (dx, dy, sx, sy) in ((0.23, 0, 0.04, 0.38), (-0.23, 0, 0.04, 0.38), (0, 0.17, 0.5, 0.04), (0, -0.17, 0.5, 0.04)):
                box(c, (x + dx, y + dy, z + 0.15), (sx, sy, 0.26), (0, 0, rot))
            for b in range(6):
                cyl(B.bm("glass_dark"), (x - 0.15 + (b % 3) * 0.15, y - 0.08 + (b // 3) * 0.16, z + 0.04),
                    (x - 0.15 + (b % 3) * 0.15, y - 0.08 + (b // 3) * 0.16, z + 0.3), 0.032, seg=8)

    def bag(x, y, s, mat="trash_bag"):
        tb = B.bm(mat)
        sphere(tb, (x, y, 0.2 * s), 0.3 * s, scale=(1.0, 0.85, 0.75), rot=(0, 0, r.uniform(0, 3)))
        cyl(tb, (x, y, 0.38 * s), (x + 0.03, y, 0.5 * s), 0.05 * s, 0.02, seg=6)

    basin(-1.35, -18.0)
    basin(1.35, -7.5, 0.8)
    crates(-1.4, -12.2, 3, "crate_green")
    crates(-1.42, -11.6, 2, "crate_green")
    crates(1.35, -2.0, 2, "crate_yellow")
    for (x, y, s) in ((1.35, -22.0, 1.0), (1.2, -21.6, 0.8), (1.45, -21.2, 0.9)):
        bag(x, y, s)
    bag(-1.3, -27.0, 0.9, "trash_bag_white")
    bag(-1.45, -26.6, 0.7)
    cyl(B.bm("barrel_blue"), (1.4, -15.6, 0.0), (1.4, -15.6, 0.82), 0.26, seg=20)
    cyl(B.bm("metal_dark"), (1.4, -15.6, 0.82), (1.4, -15.6, 0.84), 0.24, seg=20)
    cb = B.bm("cardboard")
    box(cb, (-1.3, -4.6, 0.2), (0.55, 0.45, 0.4), (0, 0, 0.2))
    box(cb, (-1.28, -4.5, 0.55), (0.45, 0.4, 0.3), (0, 0, -0.15))
    # styrofoam planters with greens (people grow green onions in these)
    for (x, y) in ((1.4, -10.2), (1.4, -9.6), (-1.4, -24.3)):
        box(B.bm("styrofoam"), (x, y, 0.15), (0.4, 0.55, 0.3))
        for k in range(7):
            px, py = x + r.uniform(-0.13, 0.13), y + r.uniform(-0.2, 0.2)
            cyl(B.bm("plant"), (px, py, 0.28), (px + r.uniform(-0.08, 0.08), py + r.uniform(-0.08, 0.08), 0.28 + r.uniform(0.2, 0.45)),
                0.012, 0.004, seg=4)


def mouth():
    """Cross street and the building across it, closing the view out of the alley."""
    g = B.bm("ground", uv="keep")
    lib.grid_surface(g, 8, 4, lambda u, v: lib.Vector((-9 + u * 18, Y_NEAR - 6 + v * 6, -0.002)),
                     uv_fn=lambda u, v: (u * 5, v))
    yf = Y_NEAR - 5.5
    box_minmax(B.bm("plaster_green"), (-9, yf - 3, 0.0), (9, yf, 12.0))
    box_minmax(B.bm("trim"), (-9, yf - 0.05, 3.1), (9, yf + 0.08, 3.4))
    # shop front with a lit shutter window and an awning
    box_minmax(B.bm("win_warm"), (-1.6, yf - 0.01, 0.3), (1.2, yf + 0.01, 2.6))
    box_minmax(B.bm("metal_dark"), (-1.7, yf, 2.6), (1.3, yf + 0.9, 2.7))
    box_minmax(B.bm("metal_dark"), (-1.45, yf, 2.72), (1.05, yf + 0.03, 3.08))
    lib.grid_surface(B.bm("sign_hof", uv="keep"), 1, 1,
                     lambda u, v: lib.Vector((1.0 - u * 2.4, yf + 0.04, 2.75 + v * 0.3)), uv_fn=lambda u, v: (u, v))
    for x, z, lit in ((-2.6, 4.6, "win_cool"), (-0.4, 4.6, "glass_dark"), (1.9, 4.6, "win_warm"),
                      (-2.2, 7.4, "glass_dark"), (0.2, 7.4, "win_warm"), (2.4, 7.4, "glass_dark")):
        box_minmax(B.bm(lit), (x - 0.55, yf - 0.01, z - 0.5), (x + 0.55, yf + 0.01, z + 0.5))
        box_minmax(B.bm("trim"), (x - 0.62, yf, z - 0.6), (x + 0.62, yf + 0.12, z - 0.52))
    # street light on the far side
    cyl(B.bm("metal_dark"), (2.6, yf + 0.6, 0), (2.6, yf + 0.6, 4.2), 0.06, seg=8)
    cyl(B.bm("metal_dark"), (2.6, yf + 0.6, 4.2), (2.0, yf + 0.9, 4.4), 0.04, seg=6)
    sphere(B.bm("lamp_warm"), (1.95, yf + 0.92, 4.32), 0.09)


def dead_end():
    # building closing the alley behind the tent
    box_minmax(B.bm("plaster"), (-HALF_W - 3, Y_END, 0.0), (HALF_W + 3, Y_END + 3, 10.5))
    box_minmax(B.bm("trim"), (-HALF_W - 3, Y_END - 0.08, 10.3), (HALF_W + 3, Y_END + 0.1, 10.5))
    box_minmax(B.bm("curb"), (-HALF_W - 3, Y_END - 0.05, 3.15), (HALF_W + 3, Y_END, 3.3))
    for x, z, lit in ((-0.9, 4.6, "win_warm"), (0.8, 4.6, "glass_dark"), (-0.6, 7.5, "glass_dark"), (0.9, 7.5, "win_cool")):
        w = 1.0
        fr = B.bm("trim")
        box(fr, (x, Y_END - 0.03, z + 0.56), (w + 0.14, 0.08, 0.07))
        box(fr, (x, Y_END - 0.06, z - 0.56), (w + 0.14, 0.14, 0.07))
        box(B.bm(lit), (x, Y_END - 0.005, z), (w, 0.01, 1.05))
        box(fr, (x, Y_END - 0.03, z), (0.035, 0.06, 1.05))
    ac_y = Y_END
    a = B.bm("ac")
    box(a, (1.0, ac_y - 0.22, 3.55), (0.78, 0.34, 0.58))
    disc(B.bm("metal_dark"), (1.08, ac_y - 0.395, 3.55), 0.21, seg=28, rot=(math.pi / 2, 0, 0))
    # gas meter cluster
    g = B.bm("gas_pipe")
    cyl(g, (-1.75, Y_END - 0.06, 2.6), (1.75, Y_END - 0.06, 2.6), 0.022, seg=8)
    cyl(g, (-1.3, Y_END - 0.06, 1.4), (-1.3, Y_END - 0.06, 2.6), 0.018, seg=8)
    box(B.bm("metal"), (-1.3, Y_END - 0.1, 1.3), (0.2, 0.12, 0.24))


ground()
for side, segs in ((-1, LEFT), (1, RIGHT)):
    for i, (y0, y1, h, mat, sb) in enumerate(segs):
        building(side, y0, y1, h, mat, sb, seed=100 * i + (7 if side > 0 else 3))
gas_line(1, -16.5, -8.6, 2.55, [(-15.2, 1.5), (-11.0, 1.5)])
gas_line(-1, -23.4, -15.6, 2.7, [(-21.8, 1.5), (-17.0, 1.5)])
gas_line(-1, -6.9, 3.3, 2.5, [(-5.0, 1.45)])
wires()
lamps_and_signs()
props()
dead_end()
mouth()

B.finalize(M)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
lib.export_glb(os.path.abspath(OUT))
print("wrote", os.path.abspath(OUT))
