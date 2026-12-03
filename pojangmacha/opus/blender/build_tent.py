"""The pojangmacha: tarp tent, frame, counter with pots, stools, table, bulb.

Run: blender --background --python blender/build_tent.py
Out: assets/tent.glb

Blender frame (Z up): tent front faces -Y (toward the alley mouth).
Named empties (steam_*, light_bulb, bulb_pivot) are read by three.js.
"""
import math
import os
import sys

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402
from lib import Batch, Vector, box, box_minmax, cyl, disc, sphere, tube  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "assets", "tent.glb")

TX = 1.42            # half width
YF, YB = -0.9, 2.3   # front / back frame lines
YO = -1.12           # front overhang edge
EZ, RZ = 1.98, 2.55  # eave / ridge height
VB = 1.86            # valance bottom (top of the front opening)
ARCHES = (YF, 0.2, 1.25, YB)
COUNTER_Z = 0.88

lib.reset_scene()
R = lib.rng(9)

M = {
    "tarp": lib.material("tarp", (0.95, 0.38, 0.06), 0.75, emit=(1.0, 0.45, 0.1), emit_strength=0.6),
    "tarp_valance": lib.material("tarp_valance", (0.95, 0.38, 0.06), 0.75, emit=(1.0, 0.45, 0.1), emit_strength=0.6),
    "vinyl": lib.material("vinyl", (0.8, 0.85, 0.85), 0.08, alpha=0.18),
    "vinyl_window": lib.material("vinyl_window", (0.9, 0.7, 0.5), 0.5, alpha=0.6),
    "frame": lib.material("frame", (0.55, 0.56, 0.58), 0.35, 0.9),
    "rope": lib.material("rope", (0.75, 0.7, 0.6), 0.9),
    "counter_steel": lib.material("counter_steel", (0.7, 0.7, 0.72), 0.25, 1.0),
    "wood_panel": lib.material("wood_panel", (0.3, 0.17, 0.08), 0.6),
    "steel_pot": lib.material("steel_pot", (0.75, 0.75, 0.77), 0.2, 1.0),
    "burner": lib.material("burner", (0.04, 0.04, 0.045), 0.5, 0.6),
    "broth": lib.material("broth", (0.35, 0.22, 0.08), 0.08),
    "sauce": lib.material("sauce", (0.6, 0.05, 0.01), 0.15),
    "ricecake": lib.material("ricecake", (0.95, 0.75, 0.6), 0.35),
    "fishcake": lib.material("fishcake", (0.8, 0.6, 0.35), 0.5),
    "scallion": lib.material("scallion", (0.2, 0.5, 0.1), 0.4),
    "egg": lib.material("egg", (0.75, 0.45, 0.25), 0.3),
    "skewer": lib.material("skewer", (0.75, 0.65, 0.45), 0.7),
    "bottle_green": lib.material("bottle_green", (0.1, 0.45, 0.2), 0.05, alpha=0.6),
    "cap_green": lib.material("cap_green", (0.1, 0.4, 0.15), 0.4, 0.6),
    "plate": lib.material("plate", (0.35, 0.6, 0.45), 0.25),
    "glass_clear": lib.material("glass_clear", (0.9, 0.95, 0.95), 0.05, alpha=0.3),
    "stool_red": lib.material("stool_red", (0.7, 0.05, 0.04), 0.35),
    "stool_blue": lib.material("stool_blue", (0.04, 0.2, 0.6), 0.35),
    "stool_green": lib.material("stool_green", (0.08, 0.42, 0.18), 0.35),
    "table_top": lib.material("table_top", (0.72, 0.72, 0.74), 0.3, 0.9),
    "bulb_glass": lib.material("bulb_glass", (1.0, 0.8, 0.5), 0.2, emit=(1.0, 0.72, 0.4), emit_strength=20.0),
    "bulb_socket": lib.material("bulb_socket", (0.03, 0.03, 0.03), 0.5),
    "cord": lib.material("cord", (0.02, 0.02, 0.02), 0.6),
    "lpg": lib.material("lpg", (0.55, 0.6, 0.65), 0.35, 0.7),
    "crate_yellow": lib.material("crate_yellow", (0.75, 0.55, 0.05), 0.45),
    "menu": lib.material("menu", (0.9, 0.88, 0.8), 0.6),
    "jar": lib.material("jar", (0.6, 0.15, 0.05), 0.3),
}

B = Batch("tent")


def arch_z(x):
    t = min(1.0, abs(x) / TX)
    return EZ + (RZ - EZ) * (1.0 - t * t)


def sag(y):
    """Fabric droop between the arches, and a soft droop at the front lip."""
    if y < YF:
        return 0.07 * (YF - y) / (YF - YO)
    for a, b in zip(ARCHES, ARCHES[1:]):
        if a <= y <= b:
            return 0.035 * math.sin(math.pi * (y - a) / (b - a))
    return 0.0


# -------------------------------------------------------------------- tarp
def tarp():
    t = B.bm("tarp", uv="box", uv_scale=1.0)

    def roof(u, v):
        x = (-TX - 0.05) + u * 2 * (TX + 0.05)
        y = YO + v * (YB + 0.06 - YO)
        z = arch_z(x) - sag(y) + 0.012 * lib.nz(x * 3, y * 3, 0.5)
        if abs(x) > TX:
            z -= (abs(x) - TX) * 1.2
        return Vector((x, y, z))

    lib.grid_surface(t, 36, 48, roof)

    for s in (-1, 1):
        win = ((-0.62, 0.32), (0.62, 1.62))

        def keep(u, v):
            y = YF + u * (YB - YF)
            z = 0.03 + v * (EZ - 0.03)
            return not (0.95 < z < 1.62 and any(a < y < b for a, b in win))

        def side(u, v, s=s):
            y = YF + u * (YB - YF)
            z = 0.03 + v * (EZ - 0.03)
            fold = 0.012 * math.sin(y * 17.0) * (1.0 - v) + 0.01 * lib.nz(y * 4, z * 4, s)
            flare = 0.05 * max(0.0, 0.25 - z)
            return Vector((s * (TX + fold + flare), y, z - sag(y) * v * v))

        lib.grid_surface(t, 46, 28, side, keep=keep)
        # fogged vinyl windows in the holes
        vb = B.bm("vinyl_window")
        for a, b in win:
            lib.grid_surface(vb, 6, 4, lambda u, v, a=a, b=b, s=s: Vector((
                s * (TX - 0.01 + 0.01 * math.sin(u * 9)), a + u * (b - a), 0.95 + v * 0.67)))

    def back(u, v):
        x = -TX + u * 2 * TX
        z = 0.03 + v * (arch_z(x) - 0.03)
        return Vector((x, YB + 0.01 * math.sin(x * 15) + 0.008 * lib.nz(x * 4, z * 4, 3), z))

    lib.grid_surface(t, 24, 16, back)

    # front valance (custom UVs for the painted lettering)
    va = B.bm("tarp_valance", uv="keep")
    x0, x1 = -TX - 0.05, TX + 0.05

    def valance(u, v):
        x = x0 + u * (x1 - x0)
        top = arch_z(x) - sag(YO) + 0.004
        z = VB + v * (top - VB)
        return Vector((x, YO - 0.004 * math.sin(x * 11) * (1 - v), z))

    lib.grid_surface(va, 30, 10, valance,
                     uv_fn=lambda u, v: (u, (valance(u, v).z - VB) / (RZ - VB)))

    # rolled-up front flap and the tie-back on the right
    roll = [(x, YO - 0.04, VB + 0.01 + 0.01 * math.sin(x * 7)) for x in [-1.38 + k * 2.76 / 30 for k in range(31)]]
    tube(t, roll, lambda q: 0.055 + 0.012 * math.sin(q * 40), sides=10, caps=True)
    rope = B.bm("rope")
    for x in (-1.0, -0.2, 0.6, 1.2):
        tube(rope, [(x, YO - 0.1, VB - 0.02), (x, YO - 0.02, VB + 0.08), (x, YO + 0.03, VB + 0.02), (x + 0.02, YO - 0.08, VB - 0.15)],
             0.006, sides=4)
    bunch = [(TX - 0.1 + 0.02 * math.sin(z * 9), YO + 0.06, z) for z in [0.04 + k * (VB - 0.04) / 24 for k in range(25)]]

    def bunch_r(q):
        z = 0.04 + q * (VB - 0.04)
        pinch = 0.06 + 0.07 * min(1.0, abs(z - 1.05) / 0.5)
        return pinch + 0.015 * math.sin(q * 31)

    tube(t, bunch, bunch_r, sides=10, caps=True)
    tube(rope, [(TX - 0.1 + 0.07 * math.cos(a), YO + 0.06 + 0.07 * math.sin(a), 1.05) for a in
                (2 * math.pi * k / 12 for k in range(13))], 0.008, sides=4)

    # left front: clear vinyl sheet hanging down
    vb = B.bm("vinyl")
    lib.grid_surface(vb, 20, 10, lambda u, v: Vector((
        -TX + 0.02 + u * (TX - 0.38), YO + 0.06 + 0.025 * math.sin(u * 13) * (0.4 + v),
        0.12 + v * (VB - 0.12))))


def frame():
    f = B.bm("frame")
    r = 0.022
    for x in (-TX + 0.02, TX - 0.02):
        for y in (YF, YB - 0.02):
            cyl(f, (x, y, 0.0), (x, y, EZ - 0.02), r, seg=10)
        cyl(f, (x, YF, EZ - 0.03), (x, YB, EZ - 0.03), r, seg=10)
    for y in ARCHES:
        pts = [(x, y, arch_z(x) - 0.03) for x in [-TX + 0.02 + k * (2 * TX - 0.04) / 16 for k in range(17)]]
        tube(f, pts, r, sides=8)
    cyl(f, (0, YF, RZ - 0.03), (0, YB, RZ - 0.03), r, seg=10)
    for x in (-TX + 0.02, TX - 0.02):  # feet
        for y in (YF, YB - 0.02):
            box(f, (x, y, 0.01), (0.1, 0.1, 0.02))


# ------------------------------------------------------------------ counter
def counter():
    w = B.bm("wood_panel")
    box_minmax(w, (-1.2, 1.32, 0.0), (1.2, 1.9, COUNTER_Z - 0.04))
    for k in range(9):  # board seams on the customer face
        x = -1.2 + k * 0.3
        box(B.bm("burner"), (x, 1.315, (COUNTER_Z - 0.04) / 2), (0.012, 0.01, COUNTER_Z - 0.06))
    box_minmax(B.bm("counter_steel"), (-1.24, 1.26, COUNTER_Z - 0.04), (1.24, 1.94, COUNTER_Z))
    box_minmax(B.bm("counter_steel"), (-1.24, 1.24, COUNTER_Z - 0.05), (1.24, 1.27, COUNTER_Z + 0.02))
    # back shelf with jars/bottles and a menu board
    box_minmax(B.bm("wood_panel"), (-1.25, 2.08, 1.12), (1.25, 2.27, 1.15))
    for k in range(10):
        x = -1.1 + k * 0.24 + R.uniform(-0.03, 0.03)
        if k % 3 == 0:
            cyl(B.bm("jar"), (x, 2.18, 1.15), (x, 2.18, 1.3), 0.05, seg=10)
        else:
            bottle(x, 2.18, 1.15, B.bm("bottle_green"))
    menu = B.bm("menu", uv="keep")
    lib.grid_surface(menu, 1, 1, lambda u, v: Vector((-0.95 + u * 1.3, 2.26, 1.3 + v * 0.5)),
                     uv_fn=lambda u, v: (u, v))
    box_minmax(B.bm("wood_panel"), (-0.98, 2.265, 1.27), (0.38, 2.29, 1.83))


def bottle(x, y, z, bm, cap=True):
    cyl(bm, (x, y, z), (x, y, z + 0.17), 0.033, seg=12)
    cyl(bm, (x, y, z + 0.17), (x, y, z + 0.215), 0.033, 0.013, seg=12, caps=False)
    cyl(bm, (x, y, z + 0.215), (x, y, z + 0.26), 0.013, seg=10)
    if cap:
        cyl(B.bm("cap_green"), (x, y, z + 0.255), (x, y, z + 0.275), 0.0145, seg=10)


def pot_walls(bm, c, r, z0, z1, thick=0.008):
    cyl(bm, (c[0], c[1], z0), (c[0], c[1], z1), r, seg=28, caps=False)
    cyl(bm, (c[0], c[1], z0 + 0.005), (c[0], c[1], z1), r - thick, seg=28, caps=False)
    disc(bm, (c[0], c[1], z0), r, seg=28)
    tube(bm, [(c[0] + r * math.cos(a), c[1] + r * math.sin(a), z1) for a in
              (2 * math.pi * k / 32 for k in range(33))], thick * 0.8, sides=5)


def surface_disc(mat, c, r, z, amp, seed):
    lib.grid_surface(B.bm(mat), 6, 28, lambda u, v: Vector((
        c[0] + u * r * math.cos(v * 2 * math.pi), c[1] + u * r * math.sin(v * 2 * math.pi),
        z + amp * lib.nz(c[0] * 7 + u * 5 * math.cos(v * 6.283), c[1] + u * 5 * math.sin(v * 6.283), seed))))


def burner(c):
    b = B.bm("burner")
    cyl(b, (c[0], c[1], COUNTER_Z), (c[0], c[1], COUNTER_Z + 0.05), 0.17, 0.15, seg=20)
    for k in range(4):
        a = k * math.pi / 2 + 0.4
        box(b, (c[0] + 0.12 * math.cos(a), c[1] + 0.12 * math.sin(a), COUNTER_Z + 0.06), (0.08, 0.015, 0.02), (0, 0, a))
    cyl(b, (c[0] + 0.1, c[1] - 0.16, COUNTER_Z + 0.025), (c[0] + 0.1, c[1] - 0.2, COUNTER_Z + 0.025), 0.018, seg=8)


def pots():
    # eomuk (fish cake skewers) tray
    ex, ey = -0.62, 1.6
    s = B.bm("steel_pot")
    zt = COUNTER_Z + 0.13
    box_minmax(s, (ex - 0.27, ey - 0.17, COUNTER_Z), (ex + 0.27, ey + 0.17, COUNTER_Z + 0.01))
    for (lo, hi) in (((ex - 0.27, ey - 0.17), (ex + 0.27, ey - 0.16)), ((ex - 0.27, ey + 0.16), (ex + 0.27, ey + 0.17)),
                     ((ex - 0.27, ey - 0.17), (ex - 0.26, ey + 0.17)), ((ex + 0.26, ey - 0.17), (ex + 0.27, ey + 0.17))):
        box_minmax(s, (*lo, COUNTER_Z), (*hi, zt))
    for x in (ex - 0.09, ex + 0.09):  # dividers
        box_minmax(s, (x - 0.004, ey - 0.16, COUNTER_Z), (x + 0.004, ey + 0.16, zt - 0.02))
    surface_disc_rect("broth", ex, ey, 0.26, 0.16, zt - 0.025)
    for k in range(11):
        x = ex - 0.23 + k * 0.046 + R.uniform(-0.01, 0.01)
        y0 = ey + R.uniform(0.02, 0.12)
        base = Vector((x, y0, COUNTER_Z + 0.03))
        top = Vector((x + R.uniform(-0.03, 0.03), ey - 0.21 - R.uniform(0, 0.05), zt + 0.16 + R.uniform(0, 0.06)))
        cyl(B.bm("skewer"), base, top, 0.0035, seg=5)
        d = (top - base).normalized()
        fc = B.bm("fishcake")
        for j in range(4):  # folded ribbon of fish cake on the stick
            p = base + d * (0.035 + j * 0.032)
            box(fc, p, (0.07, 0.012, 0.035), (math.atan2(d.y, d.z) * -1 + (0.5 if j % 2 else -0.5), 0, R.uniform(-0.2, 0.2)))
    # ladle resting in the tray
    cyl(B.bm("steel_pot"), (ex + 0.2, ey + 0.05, zt - 0.03), (ex + 0.34, ey - 0.18, zt + 0.2), 0.006, seg=6)
    sphere(B.bm("steel_pot"), (ex + 0.2, ey + 0.05, zt - 0.03), 0.04, scale=(1, 1, 0.5))
    lib.empty("steam_eomuk", (ex, ey, zt))

    # tteokbokki pan
    tx_, ty = 0.1, 1.6
    burner((tx_, ty))
    pz = COUNTER_Z + 0.07
    pot_walls(B.bm("steel_pot"), (tx_, ty), 0.29, pz, pz + 0.065, 0.007)
    surface_disc("sauce", (tx_, ty), 0.283, pz + 0.045, 0.008, 2.0)
    rc = B.bm("ricecake")
    for k in range(34):
        a = R.uniform(0, 2 * math.pi)
        rr = math.sqrt(R.random()) * 0.24
        c = Vector((tx_ + rr * math.cos(a), ty + rr * math.sin(a), pz + 0.05))
        h = R.uniform(0, math.pi)
        d = Vector((math.cos(h), math.sin(h), R.uniform(-0.1, 0.1))) * R.uniform(0.035, 0.045)
        cyl(rc, c - d, c + d, 0.016, seg=8)
    fc = B.bm("fishcake")
    for k in range(6):
        a = R.uniform(0, 2 * math.pi)
        rr = R.uniform(0.05, 0.22)
        box(fc, (tx_ + rr * math.cos(a), ty + rr * math.sin(a), pz + 0.052), (0.07, 0.04, 0.006),
            (R.uniform(-0.3, 0.3), R.uniform(-0.3, 0.3), R.uniform(0, 3)))
    sc = B.bm("scallion")
    for k in range(18):
        a = R.uniform(0, 2 * math.pi)
        rr = R.uniform(0.0, 0.25)
        c = Vector((tx_ + rr * math.cos(a), ty + rr * math.sin(a), pz + 0.056))
        h = R.uniform(0, math.pi)
        d = Vector((math.cos(h), math.sin(h), 0)) * 0.03
        cyl(sc, c - d, c + d, 0.004, seg=5)
    for k in range(2):
        sphere(B.bm("egg"), (tx_ - 0.1 + k * 0.17, ty + 0.12 - k * 0.2, pz + 0.055), 0.028, scale=(1, 1, 1.3))
    lib.empty("steam_tteok", (tx_, ty, pz + 0.05))

    # stock pot with a lid leaning on it
    sx, sy = 0.78, 1.64
    burner((sx, sy))
    pot_walls(B.bm("steel_pot"), (sx, sy), 0.16, pz, pz + 0.27, 0.008)
    surface_disc("broth", (sx, sy), 0.152, pz + 0.235, 0.004, 5.0)
    for s_ in (-1, 1):
        tube(B.bm("steel_pot"), [(sx + s_ * 0.16, sy - 0.04, pz + 0.22), (sx + s_ * 0.2, sy - 0.03, pz + 0.23),
                                 (sx + s_ * 0.2, sy + 0.03, pz + 0.23), (sx + s_ * 0.16, sy + 0.04, pz + 0.22)], 0.007, sides=5)
    lid = B.bm("steel_pot")
    disc(lid, (sx + 0.06, sy + 0.24, COUNTER_Z + 0.17), 0.165, seg=28, rot=(1.25, 0, 0))
    sphere(lid, (sx + 0.06, sy + 0.2, COUNTER_Z + 0.18), 0.02)
    lib.empty("steam_soup", (sx, sy, pz + 0.24))

    # bottles, plates, paper cups on the counter
    for k, x in enumerate((1.0, 1.08, 1.15)):
        bottle(x, 1.45 + k * 0.06, COUNTER_Z, B.bm("bottle_green"))
    p = B.bm("plate")
    for k in range(7):
        cyl(p, (-1.05, 1.45, COUNTER_Z + k * 0.013), (-1.05, 1.45, COUNTER_Z + k * 0.013 + 0.01), 0.1 - 0.002 * (k == 6), 0.11, seg=20)
    for k in range(6):
        cyl(B.bm("menu"), (-1.08, 1.75, COUNTER_Z + k * 0.02), (-1.08, 1.75, COUNTER_Z + k * 0.02 + 0.08), 0.032, 0.04, seg=12,
            caps=False)


def surface_disc_rect(mat, cx, cy, hx, hy, z):
    lib.grid_surface(B.bm(mat), 10, 6, lambda u, v: Vector((
        cx - hx + u * 2 * hx, cy - hy + v * 2 * hy, z + 0.003 * lib.nz(u * 6, v * 4, 1.0))))


# ---------------------------------------------------------- stools & table
def stool(x, y, color, rot=0.0, tilt=0.0):
    b = B.bm(color)
    m = lib.Matrix.Translation(Vector((x, y, 0))) @ lib.Euler((tilt, 0, rot)).to_matrix().to_4x4()

    def P(px, py, pz):
        return m @ Vector((px, py, pz))

    cyl(b, P(0, 0, 0.395), P(0, 0, 0.425), 0.16, seg=24)
    cyl(b, P(0, 0, 0.35), P(0, 0, 0.395), 0.165, 0.162, seg=24, caps=False)
    box(B.bm("burner"), P(0, 0.07, 0.4255), (0.08, 0.025, 0.002), (tilt, 0, rot))  # handle slot
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        cyl(b, P(0.12 * math.cos(a), 0.12 * math.sin(a), 0.36), P(0.175 * math.cos(a), 0.175 * math.sin(a), 0.0), 0.022, 0.018, seg=6)
    tube(b, [P(0.158 * math.cos(a), 0.158 * math.sin(a), 0.11) for a in
             (math.pi / 4 + 2 * math.pi * k / 16 for k in range(17))], 0.012, sides=5)


def table(x, y):
    t = B.bm("table_top")
    zt = 0.56
    cyl(t, (x, y, zt - 0.02), (x, y, zt), 0.33, seg=32)
    tube(t, [(x + 0.33 * math.cos(a), y + 0.33 * math.sin(a), zt - 0.01) for a in
             (2 * math.pi * k / 32 for k in range(33))], 0.012, sides=6)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        cyl(B.bm("frame"), (x + 0.2 * math.cos(a), y + 0.2 * math.sin(a), zt - 0.02),
            (x + 0.26 * math.cos(a), y + 0.26 * math.sin(a), 0.0), 0.012, seg=6)
    bottle(x - 0.12, y + 0.1, zt, B.bm("bottle_green"))
    for gx, gy in ((x + 0.1, y + 0.15), (x - 0.18, y - 0.12)):
        cyl(B.bm("glass_clear"), (gx, gy, zt), (gx, gy, zt + 0.06), 0.022, 0.026, seg=12)
    p = B.bm("plate")
    cyl(p, (x + 0.08, y - 0.05, zt), (x + 0.08, y - 0.05, zt + 0.015), 0.09, 0.13, seg=24)
    surface_disc("sauce", (x + 0.08, y - 0.05), 0.1, zt + 0.018, 0.004, 7.0)
    rc = B.bm("ricecake")
    for k in range(7):
        a = R.uniform(0, 6.28)
        c = Vector((x + 0.08 + 0.06 * math.cos(a) * R.random(), y - 0.05 + 0.06 * math.sin(a) * R.random(), zt + 0.03))
        d = Vector((math.cos(a * 2), math.sin(a * 2), 0)) * 0.035
        cyl(rc, c - d, c + d, 0.015, seg=8)
    m = B.bm("steel_pot")
    for k in range(2):
        box(m, (x + 0.2 + k * 0.012, y - 0.08, zt + 0.003), (0.006, 0.2, 0.004), (0, 0, 0.3))


def bulb():
    """Separate batch parented to bulb_pivot so three.js can sway it."""
    pivot = lib.empty("bulb_pivot", (0.0, 0.9, RZ - 0.03))
    bb = Batch("bulb")
    cord_bottom = 1.94
    tube(bb.bm("cord"), [(0, 0.9, RZ - 0.03), (0.0, 0.9, cord_bottom)], 0.004, sides=5)
    sk = bb.bm("bulb_socket")
    cyl(sk, (0, 0.9, cord_bottom + 0.005), (0, 0.9, 1.89), 0.017, 0.019, seg=12)
    cyl(sk, (0, 0.9, 1.89), (0, 0.9, 1.875), 0.014, seg=12)
    g = bb.bm("bulb_glass")
    cyl(g, (0, 0.9, 1.875), (0, 0.9, 1.85), 0.013, 0.022, seg=14, caps=False)
    sphere(g, (0, 0.9, 1.82), 0.036, seg=18, rings=12)
    objs = bb.finalize(M)
    # Children carry pivot-relative coordinates (no parent-inverse matrices,
    # which the glTF exporter does not preserve reliably).
    offset = lib.Matrix.Translation(-pivot.location)
    for o in objs:
        o.data.transform(offset)
        o.parent = pivot
    light = lib.empty("light_bulb", Vector((0.0, 0.9, 1.82)) - pivot.location)
    light.parent = pivot
    # extension cord running from the pivot along the ridge pipe to the back
    tube(B.bm("cord"), [(0, 0.9, RZ - 0.03), (0.02, 1.4, RZ - 0.01), (0.03, 2.0, RZ - 0.02), (0.05, 2.28, RZ - 0.15),
                         (0.4, 2.29, 1.4)], 0.004, sides=5)


def outside():
    l = B.bm("lpg")
    cx, cy = 1.6, 1.75
    cyl(l, (cx, cy, 0.05), (cx, cy, 0.75), 0.15, seg=20)
    sphere(l, (cx, cy, 0.75), 0.15, scale=(1, 1, 0.45), seg=20)
    cyl(l, (cx, cy, 0.0), (cx, cy, 0.06), 0.13, seg=20, caps=False)
    cyl(B.bm("burner"), (cx, cy, 0.8), (cx, cy, 0.9), 0.03, seg=8)
    tube(B.bm("cord"), [(cx, cy, 0.88), (cx - 0.12, cy - 0.05, 0.6), (cx - 0.18, cy - 0.1, 0.02), (1.2, 1.5, 0.02),
                        (1.0, 1.45, 0.02)], 0.008, sides=5)
    c = B.bm("crate_yellow")
    for k in range(3):
        z = k * 0.3
        box(c, (-1.62, 1.2, z + 0.02), (0.38, 0.5, 0.04))
        for (dx, dy, sx, sy) in ((0.17, 0, 0.04, 0.5), (-0.17, 0, 0.04, 0.5), (0, 0.23, 0.38, 0.04), (0, -0.23, 0.38, 0.04)):
            box(c, (-1.62 + dx, 1.2 + dy, z + 0.15), (sx, sy, 0.26))


tarp()
frame()
counter()
pots()
stool(-0.72, 1.0, "stool_red", 0.3)
stool(-0.06, 0.96, "stool_blue", 0.9)
stool(0.6, 1.02, "stool_red", 0.1)
table(0.55, -0.32)
stool(0.08, -0.5, "stool_green", 0.5)
stool(1.0, -0.62, "stool_blue", 0.2)
stool(-0.95, -1.62, "stool_red", 0.7)  # left out in the rain
outside()
bulb()

B.finalize(M)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
lib.export_glb(os.path.abspath(OUT))
print("wrote", os.path.abspath(OUT))
