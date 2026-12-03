"""Build assets/alley.glb: narrow Korean back-alley on a rainy night."""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from common_blender import (
    reset_scene,
    make_pbr_mat,
    add_box,
    add_cylinder,
    add_pipe,
    add_catenary_cable,
    add_mesh_from_verts_faces,
    export_glb,
)


def add_puddle(name, cx, cz, rx, rz, mat, seed_phase=0.0):
    """Create an organic multi-lobed puddle polygon at y=0.008."""
    segs = 28
    verts = [(cx, 0.008, cz)]
    for i in range(segs):
        a = (i / segs) * math.tau
        wobble = (
            1.0
            + 0.16 * math.sin(2.0 * a + seed_phase)
            + 0.11 * math.cos(3.0 * a - seed_phase * 1.3)
            + 0.06 * math.sin(5.0 * a + seed_phase * 0.7)
        )
        vx = cx + math.cos(a) * rx * wobble
        vz = cz + math.sin(a) * rz * wobble
        verts.append((vx, 0.008, vz))
    faces = []
    for i in range(segs):
        nxt = 1 + ((i + 1) % segs)
        faces.append((0, 1 + i, nxt))
    add_mesh_from_verts_faces(name, verts, faces, mat=mat, smooth=True)


def add_ac_unit(prefix, x_wall, side, y, z, mats):
    """Wall-mounted outdoor AC condenser unit with grille and brackets."""
    w, h, d = 0.32, 0.56, 0.78
    cx = x_wall - side * (w * 0.5 + 0.05)
    add_box(f"{prefix}_Body", (cx, y, z), (w, h, d), mat=mats["ac_body"], bevel=0.012)
    # Fan grille recess on face pointing into alley
    gx = x_wall - side * (w + 0.055)
    add_cylinder(
        f"{prefix}_FanRim",
        (gx, y, z - 0.08),
        0.20,
        0.20,
        0.025,
        segments=20,
        mat=mats["dark_metal"],
        rot=(0.0, 0.0, math.pi * 0.5),
    )
    # Brackets underneath
    for dz in (-0.28, 0.28):
        add_box(
            f"{prefix}_BrkH_{dz:.1f}",
            (x_wall - side * 0.20, y - h * 0.5 - 0.02, z + dz),
            (0.40, 0.035, 0.035),
            mat=mats["rust_metal"],
        )
        add_box(
            f"{prefix}_BrkV_{dz:.1f}",
            (x_wall - side * 0.02, y - h * 0.5 - 0.16, z + dz),
            (0.035, 0.28, 0.035),
            mat=mats["rust_metal"],
        )


def add_plastic_crate(prefix, x, y, z, rot_y, mat):
    """Korean beer/soju bottle crate with recessed sides."""
    w, h, d = 0.44, 0.32, 0.34
    add_box(f"{prefix}_Base", (x, y + 0.02, z), (w, 0.04, d), mat=mat, rot=(0, rot_y, 0), bevel=0.005)
    # Corner posts
    for sx in (-1, 1):
        for sz in (-1, 1):
            px = sx * (w * 0.5 - 0.022)
            pz = sz * (d * 0.5 - 0.022)
            rx = x + px * math.cos(rot_y) - pz * math.sin(rot_y)
            rz = z + px * math.sin(rot_y) + pz * math.cos(rot_y)
            add_box(
                f"{prefix}_Post_{sx}_{sz}",
                (rx, y + h * 0.5, rz),
                (0.045, h, 0.045),
                mat=mat,
                rot=(0, rot_y, 0),
                bevel=0.004,
            )
    # Top rim and mid rim
    for ry_off, bh in ((h - 0.025, 0.05), (h * 0.52, 0.04)):
        add_box(f"{prefix}_RimF_{ry_off:.2f}", (x, y + ry_off, z), (w, bh, d), mat=mat, rot=(0, rot_y, 0), bevel=0.004)


def build_alley():
    reset_scene()

    mats = {
        "asphalt": make_pbr_mat("Mat_Alley_Asphalt", (0.045, 0.048, 0.056), roughness=0.26, metallic=0.02, coat_weight=0.55, coat_roughness=0.14),
        "puddle": make_pbr_mat("Mat_Puddle_Water", (0.015, 0.018, 0.025), roughness=0.03, metallic=0.15, coat_weight=1.0, coat_roughness=0.02),
        "curb": make_pbr_mat("Mat_Alley_Curb", (0.11, 0.115, 0.125), roughness=0.42, coat_weight=0.35, coat_roughness=0.22),
        "brick_dark": make_pbr_mat("Mat_Wall_Brick", (0.12, 0.09, 0.085), roughness=0.62, coat_weight=0.25, coat_roughness=0.28),
        "concrete_wet": make_pbr_mat("Mat_Wall_Concrete", (0.13, 0.135, 0.145), roughness=0.58, coat_weight=0.28, coat_roughness=0.25),
        "tile_plinth": make_pbr_mat("Mat_Wall_Tile", (0.08, 0.095, 0.11), roughness=0.25, coat_weight=0.6, coat_roughness=0.12),
        "dark_metal": make_pbr_mat("Mat_Dark_Metal", (0.06, 0.065, 0.075), roughness=0.36, metallic=0.75),
        "rust_metal": make_pbr_mat("Mat_Rust_Metal", (0.16, 0.09, 0.06), roughness=0.68, metallic=0.55),
        "pipe_pvc": make_pbr_mat("Mat_Pipe_PVC", (0.18, 0.19, 0.20), roughness=0.32, coat_weight=0.45, coat_roughness=0.18),
        "ac_body": make_pbr_mat("Mat_AC_Unit", (0.28, 0.29, 0.30), roughness=0.48, metallic=0.2),
        "awning": make_pbr_mat("Mat_Awning_Metal", (0.09, 0.11, 0.13), roughness=0.38, metallic=0.65),
        "window_dark": make_pbr_mat("Mat_Window_Dark", (0.03, 0.045, 0.065), roughness=0.12, metallic=0.2, coat_weight=0.8),
        "window_warm": make_pbr_mat("Mat_Window_Warm", (0.65, 0.44, 0.20), roughness=0.2, emission_color=(1.0, 0.68, 0.32), emission_strength=1.4),
        "window_cool": make_pbr_mat("Mat_Window_Cool", (0.22, 0.38, 0.52), roughness=0.2, emission_color=(0.35, 0.65, 0.95), emission_strength=0.9),
        "neon_cyan": make_pbr_mat("Mat_Neon_Cyan", (0.15, 0.65, 0.85), roughness=0.2, emission_color=(0.22, 0.82, 1.0), emission_strength=4.5),
        "neon_red": make_pbr_mat("Mat_Neon_Red", (0.85, 0.18, 0.15), roughness=0.2, emission_color=(1.0, 0.24, 0.18), emission_strength=4.0),
        "crate_blue": make_pbr_mat("Mat_Crate_Blue", (0.06, 0.18, 0.42), roughness=0.34, coat_weight=0.5, coat_roughness=0.18),
        "crate_yellow": make_pbr_mat("Mat_Crate_Yellow", (0.48, 0.34, 0.05), roughness=0.36, coat_weight=0.45, coat_roughness=0.18),
        "cable": make_pbr_mat("Mat_Cable", (0.025, 0.025, 0.03), roughness=0.45),
        "pole": make_pbr_mat("Mat_Utility_Pole", (0.14, 0.14, 0.15), roughness=0.72),
    }

    # 1. Wet asphalt road base
    add_box("Alley_Asphalt", (0.0, -0.05, 5.0), (5.4, 0.10, 19.2), mat=mats["asphalt"])

    # Side curbs / narrow drainage channels
    add_box("Alley_Curb_Left", (-2.12, 0.045, 5.0), (0.56, 0.09, 19.0), mat=mats["curb"], bevel=0.015)
    add_box("Alley_Curb_Right", (2.12, 0.045, 5.0), (0.56, 0.09, 19.0), mat=mats["curb"], bevel=0.015)

    # Storm drain grate on right side
    add_box("Drain_Frame", (1.65, 0.008, 4.8), (0.34, 0.016, 0.54), mat=mats["dark_metal"])
    for i in range(6):
        add_box(f"Drain_Bar_{i}", (1.65, 0.014, 4.58 + i * 0.088), (0.28, 0.012, 0.025), mat=mats["rust_metal"])

    # 2. Reflective puddles along the alley floor (positioned for Shots 1, 3, and 4)
    add_puddle("Puddle_TentFront", 0.32, 2.35, 1.05, 0.82, mats["puddle"], seed_phase=0.4)
    add_puddle("Puddle_MidLeft", -0.58, 4.65, 0.92, 1.15, mats["puddle"], seed_phase=1.7)
    add_puddle("Puddle_MidRight", 0.65, 6.40, 0.85, 1.05, mats["puddle"], seed_phase=2.9)
    add_puddle("Puddle_NearCam", -0.12, 8.65, 1.15, 1.25, mats["puddle"], seed_phase=4.2)

    # 3. Side alley walls (left x=-2.4, right x=+2.4)
    for side, prefix in ((-1, "WallL"), (1, "WallR")):
        wx = side * 2.42
        # Main concrete/brick building bays
        bays = [
            (-1.2, 5.6, 6.6, "brick_dark"),
            (4.4, 5.6, 7.2, "concrete_wet"),
            (10.0, 5.8, 6.8, "brick_dark"),
        ]
        for idx, (bz, bd, bh, mkey) in enumerate(bays):
            add_box(f"{prefix}_Bay_{idx}", (wx + side * 0.18, bh * 0.5, bz), (0.36, bh, bd), mat=mats[mkey])
            # Lower damp tile plinth
            add_box(f"{prefix}_Plinth_{idx}", (wx - side * 0.02, 0.55, bz), (0.06, 1.10, bd - 0.06), mat=mats["tile_plinth"], bevel=0.008)
            # Horizontal concrete ledge between stories
            add_box(f"{prefix}_Ledge_{idx}", (wx - side * 0.06, 3.05, bz), (0.14, 0.14, bd), mat=mats["curb"], bevel=0.01)

        # Vertical concrete pilasters separating bays
        for pz in (-3.6, 1.6, 7.2, 12.8):
            add_box(f"{prefix}_Pilaster_{pz:.1f}", (wx - side * 0.07, 3.5, pz), (0.18, 7.0, 0.34), mat=mats["curb"], bevel=0.015)

        # Metal awnings / rain overhangs
        for az in (2.8, 8.4):
            add_box(
                f"{prefix}_Awning_{az:.1f}",
                (wx - side * 0.28, 2.58, az),
                (0.56, 0.06, 2.1),
                mat=mats["awning"],
                rot=(0.0, 0.0, side * 0.24),
                bevel=0.006,
            )

        # Vertical drainpipes with mounting collars
        for pz in (1.35, 6.95, 11.4):
            px = wx - side * 0.09
            add_cylinder(f"{prefix}_DrainPipe_{pz:.1f}", (px, 3.2, pz), 0.048, 0.048, 6.4, segments=12, mat=mats["pipe_pvc"])
            for cy in (0.9, 2.2, 3.6, 5.0):
                add_cylinder(f"{prefix}_Clamp_{pz:.1f}_{cy:.1f}", (px, cy, pz), 0.062, 0.062, 0.04, segments=12, mat=mats["dark_metal"])

        # Windows (upper floor & ground floor)
        win_specs = [
            (2.8, 4.15, 0.95, 1.15, "window_warm" if side == -1 else "window_dark"),
            (5.6, 4.15, 0.95, 1.15, "window_dark" if side == -1 else "window_cool"),
            (8.6, 4.15, 0.95, 1.15, "window_dark"),
            (5.4, 1.65, 1.15, 0.95, "window_dark"),
        ]
        for wi, (wz, wy, ww, wh, wm) in enumerate(win_specs):
            add_box(f"{prefix}_WinFrame_{wi}", (wx - side * 0.04, wy, wz), (0.10, wh + 0.12, ww + 0.12), mat=mats["dark_metal"], bevel=0.008)
            add_box(f"{prefix}_WinPane_{wi}", (wx - side * 0.01, wy, wz), (0.04, wh, ww), mat=mats[wm])
            # Window security bars (classic Korean alley detail)
            for bi in range(-2, 3):
                add_cylinder(
                    f"{prefix}_WinBar_{wi}_{bi}",
                    (wx - side * 0.08, wy, wz + bi * (ww * 0.20)),
                    0.008,
                    0.008,
                    wh,
                    segments=8,
                    mat=mats["dark_metal"],
                )

        # Metal side door
        dz = 8.4 if side == -1 else 3.2
        add_box(f"{prefix}_DoorFrame", (wx - side * 0.04, 1.05, dz), (0.10, 2.10, 1.06), mat=mats["dark_metal"], bevel=0.008)
        add_box(f"{prefix}_DoorLeaf", (wx - side * 0.01, 1.03, dz), (0.05, 2.02, 0.96), mat=mats["rust_metal"])

    # 4. Back alley wall closing the far end behind the tent (z = -3.7)
    add_box("BackWall_Main", (-0.55, 3.6, -3.75), (4.6, 7.2, 0.40), mat=mats["brick_dark"])
    add_box("BackWall_Plinth", (-0.55, 0.65, -3.52), (4.5, 1.30, 0.08), mat=mats["tile_plinth"])
    # Narrow shadowed alley continuation on far right
    add_box("BackWall_RightRecess", (2.15, 3.6, -4.55), (1.3, 7.2, 0.40), mat=mats["concrete_wet"])
    # Upper dim window on back wall
    add_box("BackWall_WinFrame", (-0.45, 4.35, -3.52), (1.15, 1.15, 0.10), mat=mats["dark_metal"])
    add_box("BackWall_WinPane", (-0.45, 4.35, -3.54), (1.02, 1.02, 0.04), mat=mats["window_cool"])

    # 5. Wall-mounted AC units & utility meters
    add_ac_unit("AC_L1", -2.40, -1, 2.15, 4.2, mats)
    add_ac_unit("AC_L2", -2.40, -1, 3.55, 7.8, mats)
    add_ac_unit("AC_R1", 2.40, 1, 2.35, 5.6, mats)
    add_ac_unit("AC_R2", 2.40, 1, 3.75, 2.2, mats)

    # Utility meter boxes on left wall
    for mi, mz in enumerate((2.1, 2.45)):
        add_box(f"MeterBox_{mi}", (-2.30, 1.48, mz), (0.18, 0.34, 0.24), mat=mats["ac_body"], bevel=0.008)

    # 6. Glowing Korean vertical neon signboxes high on alley walls (cool cyan & deep red accents)
    # Left wall cyan vertical sign (provides cool-blue rim/reflection contrast against warm orange tent)
    add_box("Sign_Cyan_Frame", (-2.04, 4.10, 4.85), (0.14, 1.55, 0.42), mat=mats["dark_metal"], bevel=0.01)
    add_box("Sign_Cyan_Face", (-2.04, 4.10, 4.85), (0.16, 1.42, 0.34), mat=mats["neon_cyan"])
    add_pipe("Sign_Cyan_Brk1", (-2.40, 4.65, 4.85), (-2.06, 4.65, 4.85), 0.02, mat=mats["dark_metal"])
    add_pipe("Sign_Cyan_Brk2", (-2.40, 3.55, 4.85), (-2.06, 3.55, 4.85), 0.02, mat=mats["dark_metal"])

    # Right wall smaller distant red/amber signbox further down
    add_box("Sign_Red_Frame", (2.06, 3.85, 7.65), (0.14, 1.25, 0.38), mat=mats["dark_metal"], bevel=0.01)
    add_box("Sign_Red_Face", (2.06, 3.85, 7.65), (0.16, 1.12, 0.30), mat=mats["neon_red"])
    add_pipe("Sign_Red_Brk1", (2.40, 4.30, 7.65), (2.08, 4.30, 7.65), 0.02, mat=mats["dark_metal"])
    add_pipe("Sign_Red_Brk2", (2.40, 3.40, 7.65), (2.08, 3.40, 7.65), 0.02, mat=mats["dark_metal"])

    # 7. Stacked plastic beer crates near left curb (authentic alley clutter)
    add_plastic_crate("Crate_L1", -1.92, 0.09, 3.35, 0.08, mats["crate_blue"])
    add_plastic_crate("Crate_L2", -1.91, 0.41, 3.37, -0.05, mats["crate_blue"])
    add_plastic_crate("Crate_L3", -1.90, 0.09, 3.84, 0.14, mats["crate_yellow"])
    add_plastic_crate("Crate_R1", 1.92, 0.09, 6.25, -0.10, mats["crate_blue"])

    # 8. Utility pole and crisscrossing overhead power cables
    add_cylinder("Utility_Pole", (1.96, 3.4, 6.8), 0.125, 0.095, 6.8, segments=14, mat=mats["pole"])
    add_box("Pole_CrossArm1", (1.72, 5.45, 6.8), (0.85, 0.08, 0.08), mat=mats["dark_metal"])
    add_box("Pole_CrossArm2", (1.76, 4.95, 6.8), (0.72, 0.07, 0.07), mat=mats["dark_metal"])
    # Transformer drum on pole
    add_cylinder("Pole_Transformer", (1.68, 4.55, 6.72), 0.18, 0.18, 0.54, segments=14, mat=mats["ac_body"])

    cables = [
        ((-2.38, 5.35, 1.2), (2.38, 5.15, 2.4), 0.42, 0.011),
        ((-2.38, 5.65, 2.1), (1.95, 5.45, 6.8), 0.55, 0.012),
        ((-2.38, 5.05, 4.2), (1.95, 4.95, 6.8), 0.38, 0.009),
        ((-2.38, 5.85, 5.8), (2.38, 5.40, 4.5), 0.48, 0.010),
        ((-2.38, 4.85, 7.6), (1.95, 5.45, 6.8), 0.34, 0.009),
        ((-2.38, 5.55, 9.5), (2.38, 5.20, 8.2), 0.45, 0.011),
        ((-2.38, 4.70, -1.8), (2.38, 4.95, 0.6), 0.36, 0.010),
        # Power feed line dropping down to the pojangmacha tent
        ((-2.38, 4.40, 0.4), (-1.45, 2.45, 0.2), 0.32, 0.008),
    ]
    for ci, (p0, p1, sag, rad) in enumerate(cables):
        add_catenary_cable(f"Overhead_Cable_{ci}", p0, p1, sag=sag, radius=rad, steps=18, mat=mats["cable"])

    out_path = os.path.join(os.path.dirname(SCRIPT_DIR), "assets", "alley.glb")
    export_glb(out_path, expected_bounds=((-2.9, -0.2, -5.0), (2.9, 7.6, 15.0), 0.5))


if __name__ == "__main__":
    build_alley()
