"""Build assets/props.glb: Korean plastic stools, steaming oden broth pot,
tteokbokki pan, aluminum kettle, green soju bottles, shot glasses, plates, and utensils.
"""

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
    add_sphere,
    export_glb,
)


def add_plastic_stool(prefix, x, y_base, z, rot_y, mat):
    """Iconic stackable Korean circular plastic stool (height = 0.45m)."""
    h = 0.45
    seat_r = 0.148
    # Seat disc + rolled outer skirt
    add_cylinder(f"{prefix}_Seat", (x, y_base + h - 0.015, z), seat_r, seat_r * 0.98, 0.026, segments=24, mat=mat)
    add_cylinder(f"{prefix}_Rim", (x, y_base + h - 0.042, z), seat_r * 0.96, seat_r, 0.036, segments=24, mat=mat, cap_ends=False)
    # 4 splayed tapered legs
    leg_angles = [math.radians(45 + i * 90) + rot_y for i in range(4)]
    for i, a in enumerate(leg_angles):
        p_top = (x + math.cos(a) * 0.105, y_base + h - 0.03, z + math.sin(a) * 0.105)
        p_bot = (x + math.cos(a) * 0.168, y_base + 0.008, z + math.sin(a) * 0.168)
        add_pipe(f"{prefix}_Leg_{i}", p_top, p_bot, 0.016, segments=10, mat=mat)
        # Foot pad
        add_cylinder(f"{prefix}_Foot_{i}", (p_bot[0], y_base + 0.008, p_bot[2]), 0.018, 0.016, 0.016, segments=10, mat=mat)

    # Cross-brace ring connecting the 4 legs at mid-height
    brace_y = y_base + 0.15
    for i in range(4):
        a0 = leg_angles[i]
        a1 = leg_angles[(i + 1) % 4]
        r_mid = 0.145
        p0 = (x + math.cos(a0) * r_mid, brace_y, z + math.sin(a0) * r_mid)
        p1 = (x + math.cos(a1) * r_mid, brace_y, z + math.sin(a1) * r_mid)
        add_pipe(f"{prefix}_Brace_{i}", p0, p1, 0.009, segments=8, mat=mat)


def add_soju_bottle(prefix, x, y_base, z, mats):
    """Iconic 360ml green glass Korean soju bottle (height ~ 0.21m)."""
    # Body
    add_cylinder(f"{prefix}_Body", (x, y_base + 0.062, z), 0.031, 0.031, 0.124, segments=18, mat=mats["soju_green"])
    # Shoulder taper
    add_cylinder(f"{prefix}_Shoulder", (x, y_base + 0.144, z), 0.031, 0.013, 0.042, segments=18, mat=mats["soju_green"])
    # Neck
    add_cylinder(f"{prefix}_Neck", (x, y_base + 0.182, z), 0.013, 0.012, 0.038, segments=16, mat=mats["soju_green"])
    # Cap
    add_cylinder(f"{prefix}_Cap", (x, y_base + 0.205, z), 0.014, 0.014, 0.016, segments=14, mat=mats["soju_cap"])
    # Wrap-around paper label
    add_cylinder(f"{prefix}_Label", (x, y_base + 0.065, z), 0.0318, 0.0318, 0.062, segments=18, mat=mats["soju_label"], cap_ends=False)


def add_shot_glass(prefix, x, y_base, z, mat):
    add_cylinder(f"{prefix}_Glass", (x, y_base + 0.028, z), 0.017, 0.023, 0.056, segments=16, mat=mat)


def add_kettle(prefix, x, y_base, z, rot_y, mats):
    """Classic dented yellow-gold anodized aluminum Korean kettle (주전자)."""
    add_cylinder(f"{prefix}_Body", (x, y_base + 0.078, z), 0.095, 0.082, 0.156, segments=22, mat=mats["kettle_gold"])
    add_cylinder(f"{prefix}_Lid", (x, y_base + 0.162, z), 0.068, 0.058, 0.018, segments=20, mat=mats["kettle_gold"])
    add_sphere(f"{prefix}_Knob", (x, y_base + 0.182, z), 0.014, u_segs=12, v_segs=10, mat=mats["dark_plastic"])
    # Spout
    dx = math.cos(rot_y)
    dz = math.sin(rot_y)
    add_pipe(
        f"{prefix}_Spout",
        (x + dx * 0.08, y_base + 0.065, z + dz * 0.08),
        (x + dx * 0.165, y_base + 0.145, z + dz * 0.165),
        0.014,
        segments=12,
        mat=mats["kettle_gold"],
    )
    # Arched handle
    px = -dz
    pz = dx
    p_l = (x + px * 0.085, y_base + 0.14, z + pz * 0.085)
    p_top_l = (x + px * 0.065, y_base + 0.235, z + pz * 0.065)
    p_top_r = (x - px * 0.065, y_base + 0.235, z - pz * 0.065)
    p_r = (x - px * 0.085, y_base + 0.14, z - pz * 0.085)
    add_pipe(f"{prefix}_H1", p_l, p_top_l, 0.007, segments=8, mat=mats["dark_plastic"])
    add_pipe(f"{prefix}_H2", p_top_l, p_top_r, 0.009, segments=8, mat=mats["dark_plastic"])
    add_pipe(f"{prefix}_H3", p_top_r, p_r, 0.007, segments=8, mat=mats["dark_plastic"])


def build_props():
    reset_scene()

    mats = {
        "stool_red": make_pbr_mat("Mat_Stool_Red", (0.76, 0.07, 0.06), roughness=0.28, coat_weight=0.65, coat_roughness=0.14),
        "stool_blue": make_pbr_mat("Mat_Stool_Blue", (0.06, 0.22, 0.68), roughness=0.28, coat_weight=0.65, coat_roughness=0.14),
        "steel_pot": make_pbr_mat("Mat_Steel_Pot", (0.74, 0.76, 0.78), roughness=0.18, metallic=0.95),
        "pan_dark": make_pbr_mat("Mat_Pan_Dark", (0.14, 0.13, 0.13), roughness=0.32, metallic=0.82),
        "oden_broth": make_pbr_mat("Mat_Oden_Broth", (0.42, 0.26, 0.09), roughness=0.06, coat_weight=0.95, coat_roughness=0.04),
        "oden_cake": make_pbr_mat("Mat_Oden_Cake", (0.82, 0.68, 0.44), roughness=0.55),
        "skewer_wood": make_pbr_mat("Mat_Skewer_Wood", (0.68, 0.52, 0.30), roughness=0.72),
        "tteok_sauce": make_pbr_mat(
            "Mat_Tteok_Sauce",
            (0.68, 0.08, 0.03),
            roughness=0.08,
            emission_color=(0.35, 0.04, 0.01),
            emission_strength=0.25,
            coat_weight=1.0,
            coat_roughness=0.05,
        ),
        "tteok_cake": make_pbr_mat("Mat_Tteok_Cake", (0.88, 0.34, 0.16), roughness=0.22, coat_weight=0.8, coat_roughness=0.1),
        "scallion": make_pbr_mat("Mat_Scallion", (0.14, 0.42, 0.12), roughness=0.35),
        "kettle_gold": make_pbr_mat("Mat_Kettle_Gold", (0.82, 0.64, 0.22), roughness=0.26, metallic=0.88),
        "dark_plastic": make_pbr_mat("Mat_Dark_Plastic", (0.06, 0.06, 0.07), roughness=0.45),
        "soju_green": make_pbr_mat("Mat_Soju_Green", (0.07, 0.42, 0.16), roughness=0.08, coat_weight=0.9, coat_roughness=0.05),
        "soju_label": make_pbr_mat("Mat_Soju_Label", (0.90, 0.92, 0.88), roughness=0.55),
        "soju_cap": make_pbr_mat("Mat_Soju_Cap", (0.12, 0.52, 0.24), roughness=0.32, metallic=0.4),
        "shot_glass": make_pbr_mat("Mat_Shot_Glass", (0.86, 0.92, 0.95), roughness=0.06, alpha=0.42, coat_weight=1.0, coat_roughness=0.04),
        "plate_white": make_pbr_mat("Mat_Plate_White", (0.88, 0.86, 0.82), roughness=0.22, coat_weight=0.6),
        "plate_red": make_pbr_mat("Mat_Plate_Red", (0.72, 0.12, 0.09), roughness=0.24, coat_weight=0.6),
        "tissue_box": make_pbr_mat("Mat_Tissue_Box", (0.92, 0.88, 0.78), roughness=0.55),
    }

    counter_y = 0.88

    # 1. Plastic Stools in front of the counter (y_base = 0.0)
    stools = [
        ("Stool_1", -0.92, 0.34, 0.25, mats["stool_red"]),
        ("Stool_2", -0.34, 0.42, -0.18, mats["stool_blue"]),
        ("Stool_3", 0.24, 0.38, 0.42, mats["stool_red"]),
        ("Stool_4", 0.86, 0.46, -0.35, mats["stool_blue"]),
        ("Stool_5", 1.24, 0.78, 0.65, mats["stool_red"]),
    ]
    for name, sx, sz, srot, smat in stools:
        add_plastic_stool(name, sx, 0.0, sz, srot, smat)

    # Extra stacked stools tucked at the left tent entrance
    for si in range(3):
        add_plastic_stool(f"Stool_Stack_{si}", -1.36, si * 0.072, 0.48, 0.12 * si, mats["stool_red"] if si % 2 == 0 else mats["stool_blue"])

    # 2. Steaming Oden / Eomuk Broth Vat at (-0.36, counter_y, -0.30)
    ox, oz = -0.36, -0.30
    ow, oh, od = 0.44, 0.15, 0.32
    # Low burner base
    add_box("Oden_Burner", (ox, counter_y + 0.02, oz), (ow + 0.02, 0.04, od + 0.02), mat=mats["pan_dark"], bevel=0.005)
    # Stainless vat walls (4 walls + bottom so broth sits recessed inside)
    vat_y = counter_y + 0.04
    t_wall = 0.014
    add_box("Oden_Bottom", (ox, vat_y + 0.008, oz), (ow, 0.016, od), mat=mats["steel_pot"])
    add_box("Oden_WallF", (ox, vat_y + oh * 0.5, oz + od * 0.5 - t_wall * 0.5), (ow, oh, t_wall), mat=mats["steel_pot"], bevel=0.003)
    add_box("Oden_WallB", (ox, vat_y + oh * 0.5, oz - od * 0.5 + t_wall * 0.5), (ow, oh, t_wall), mat=mats["steel_pot"], bevel=0.003)
    add_box("Oden_WallL", (ox - ow * 0.5 + t_wall * 0.5, vat_y + oh * 0.5, oz), (t_wall, oh, od), mat=mats["steel_pot"], bevel=0.003)
    add_box("Oden_WallR", (ox + ow * 0.5 - t_wall * 0.5, vat_y + oh * 0.5, oz), (t_wall, oh, od), mat=mats["steel_pot"], bevel=0.003)
    # Interior divider grid
    add_box("Oden_DivX", (ox, vat_y + oh * 0.5, oz), (0.008, oh - 0.01, od - 0.02), mat=mats["steel_pot"])
    # Amber broth surface
    broth_y = vat_y + oh - 0.028
    add_box("Oden_Broth", (ox, broth_y, oz), (ow - 0.03, 0.012, od - 0.03), mat=mats["oden_broth"])

    # Eomuk skewers leaning over the rim of the oden vat
    skewer_specs = [
        (-0.14, -0.06, 0.25, 0.22),
        (-0.08, -0.02, 0.18, 0.30),
        (-0.12, 0.05, 0.32, -0.18),
        (0.06, -0.05, -0.22, 0.26),
        (0.12, 0.02, -0.28, -0.15),
        (0.08, 0.07, -0.16, 0.20),
    ]
    for idx, (dx, dz, tilt_x, tilt_z) in enumerate(skewer_specs):
        p0 = (ox + dx, broth_y - 0.04, oz + dz)
        p1 = (ox + dx + tilt_x * 0.22, broth_y + 0.15, oz + dz + tilt_z * 0.22)
        add_pipe(f"Oden_Skewer_{idx}", p0, p1, 0.003, segments=6, mat=mats["skewer_wood"])
        # Folded fishcake ribbons along lower half of skewer
        for k in range(3):
            f = 0.22 + k * 0.18
            fx = p0[0] + (p1[0] - p0[0]) * f
            fy = p0[1] + (p1[1] - p0[1]) * f
            fz = p0[2] + (p1[2] - p0[2]) * f
            add_box(f"Oden_Cake_{idx}_{k}", (fx, fy, fz), (0.036, 0.016, 0.026), mat=mats["oden_cake"], rot=(0.2, idx * 0.5, 0.15), bevel=0.004)

    # Ladle resting in oden pot
    add_pipe("Oden_Ladle_Handle", (ox + 0.03, broth_y - 0.02, oz + 0.02), (ox + 0.20, broth_y + 0.16, oz - 0.10), 0.006, segments=8, mat=mats["steel_pot"])

    # 3. Wide Tteokbokki Griddle Pan at (0.36, counter_y, -0.32)
    tx, tz = 0.36, -0.32
    tw, th, td = 0.48, 0.072, 0.34
    add_box("Tteok_Burner", (tx, counter_y + 0.018, tz), (tw - 0.02, 0.036, td - 0.02), mat=mats["pan_dark"], bevel=0.004)
    pan_y = counter_y + 0.036
    add_box("Tteok_PanBot", (tx, pan_y + 0.008, tz), (tw, 0.016, td), mat=mats["pan_dark"])
    add_box("Tteok_WallF", (tx, pan_y + th * 0.5, tz + td * 0.5 - 0.008), (tw, th, 0.016), mat=mats["pan_dark"], bevel=0.003)
    add_box("Tteok_WallB", (tx, pan_y + th * 0.5, tz - td * 0.5 + 0.008), (tw, th, 0.016), mat=mats["pan_dark"], bevel=0.003)
    add_box("Tteok_WallL", (tx - tw * 0.5 + 0.008, pan_y + th * 0.5, tz), (0.016, th, td), mat=mats["pan_dark"], bevel=0.003)
    add_box("Tteok_WallR", (tx + tw * 0.5 - 0.008, pan_y + th * 0.5, tz), (0.016, th, td), mat=mats["pan_dark"], bevel=0.003)
    # Glossy red gochujang sauce
    sauce_y = pan_y + th - 0.018
    add_box("Tteok_Sauce", (tx, sauce_y, tz), (tw - 0.03, 0.014, td - 0.03), mat=mats["tteok_sauce"])

    # Mound of cylindrical rice cakes (tteok) and green scallions
    for i in range(18):
        angle = i * 2.39996  # golden angle deterministic distribution
        rad = 0.035 + 0.115 * math.sqrt(i / 18.0)
        rx = tx + math.cos(angle) * rad * 1.25
        rz = tz + math.sin(angle) * rad * 0.85
        ry = sauce_y + 0.008 + (0.010 if i < 6 else 0.002)
        add_cylinder(
            f"Tteok_Cake_{i}",
            (rx, ry, rz),
            0.011,
            0.011,
            0.052,
            segments=10,
            mat=mats["tteok_cake"],
            rot=(math.pi * 0.5 + 0.15 * math.sin(i), angle * 0.7, 0.2 * math.cos(i)),
        )
    for i in range(9):
        angle = i * 1.9 + 0.4
        rad = 0.03 + 0.095 * (i / 9.0)
        add_box(
            f"Tteok_Scallion_{i}",
            (tx + math.cos(angle) * rad * 1.2, sauce_y + 0.016, tz + math.sin(angle) * rad * 0.8),
            (0.028, 0.008, 0.010),
            mat=mats["scallion"],
            rot=(0.1, angle, 0.15),
        )

    # 4. Yellow Aluminum Kettle (주전자) at (-0.94, counter_y, -0.40)
    add_kettle("Kettle_Main", -0.94, counter_y, -0.40, 0.45, mats)

    # 5. Green Soju Bottles & Shot Glasses
    add_soju_bottle("Soju_1", 0.92, counter_y, -0.22, mats)
    add_soju_bottle("Soju_2", 1.03, counter_y, -0.32, mats)
    add_soju_bottle("Soju_3", -0.02, counter_y, -0.14, mats)

    add_shot_glass("Shot_1", 0.82, counter_y, -0.14, mats["shot_glass"])
    add_shot_glass("Shot_2", 0.96, counter_y, -0.12, mats["shot_glass"])
    add_shot_glass("Shot_3", -0.10, counter_y, -0.12, mats["shot_glass"])
    add_shot_glass("Shot_4", 0.06, counter_y, -0.16, mats["shot_glass"])

    # 6. Plates, Chopstick Holder, Tissue Box
    # Stack of melamine plates
    for pi in range(4):
        add_cylinder(
            f"Plate_Stack_{pi}",
            (-0.74, counter_y + 0.008 + pi * 0.012, -0.18),
            0.072,
            0.088,
            0.012,
            segments=20,
            mat=mats["plate_white"] if pi % 2 == 0 else mats["plate_red"],
        )
    # Single serving plate near center-right
    add_cylinder("Plate_Served", (0.74, counter_y + 0.008, -0.28), 0.065, 0.082, 0.014, segments=20, mat=mats["plate_white"])
    # Stainless chopstick holder + metal chopsticks
    cx, cz = 0.02, -0.46
    add_cylinder("Chopstick_Cup", (cx, counter_y + 0.06, cz), 0.036, 0.038, 0.12, segments=16, mat=mats["steel_pot"])
    for ci in range(8):
        a = ci * 0.8
        add_pipe(
            f"Chopstick_{ci}",
            (cx + math.cos(a) * 0.015, counter_y + 0.04, cz + math.sin(a) * 0.015),
            (cx + math.cos(a) * 0.032, counter_y + 0.21, cz + math.sin(a) * 0.032),
            0.0028,
            segments=6,
            mat=mats["steel_pot"],
        )
    # Tissue box on left side of counter
    add_box("Tissue_Box", (-1.08, counter_y + 0.048, -0.18), (0.20, 0.095, 0.115), mat=mats["tissue_box"], rot=(0.0, 0.18, 0.0), bevel=0.008)

    out_path = os.path.join(os.path.dirname(SCRIPT_DIR), "assets", "props.glb")
    export_glb(out_path, expected_bounds=((-1.7, -0.1, -0.7), (1.6, 1.4, 1.1), 0.3))


if __name__ == "__main__":
    build_props()
