"""Build assets/tent.glb: Korean street food tent (pojangmacha) with glowing orange tarp,
steel pipe frame, wooden/stainless counter, hanging incandescent bulb, and entrance lantern.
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
    add_mesh_from_verts_faces,
    export_glb,
)


def build_grid_mesh(name, nx, nz, point_fn, mat, smooth=True):
    """Build a subdivided sheet mesh from point_fn(u, v) -> (x, y, z) in Three.js coords."""
    verts = []
    for j in range(nz + 1):
        v = j / nz
        for i in range(nx + 1):
            u = i / nx
            verts.append(point_fn(u, v))
    faces = []
    stride = nx + 1
    for j in range(nz):
        for i in range(nx):
            a = j * stride + i
            b = a + 1
            c = (j + 1) * stride + i + 1
            d = (j + 1) * stride + i
            faces.append((a, b, c, d))
    return add_mesh_from_verts_faces(name, verts, faces, mat=mat, smooth=smooth)


def build_tent():
    reset_scene()

    mats = {
        "tarp_orange": make_pbr_mat(
            "Mat_Tarp_Orange",
            (0.92, 0.28, 0.04),
            roughness=0.38,
            metallic=0.0,
            emission_color=(1.0, 0.34, 0.05),
            emission_strength=1.35,
            coat_weight=0.55,
            coat_roughness=0.18,
            double_sided=True,
        ),
        "tarp_trim": make_pbr_mat(
            "Mat_Tarp_Trim",
            (0.62, 0.16, 0.03),
            roughness=0.45,
            emission_color=(0.85, 0.22, 0.04),
            emission_strength=0.45,
            coat_weight=0.4,
            double_sided=True,
        ),
        "clear_vinyl": make_pbr_mat(
            "Mat_Tarp_ClearVinyl",
            (0.85, 0.88, 0.92),
            roughness=0.16,
            alpha=0.28,
            coat_weight=0.8,
            coat_roughness=0.08,
            double_sided=True,
        ),
        "frame_steel": make_pbr_mat(
            "Mat_Tent_Frame",
            (0.46, 0.48, 0.50),
            roughness=0.32,
            metallic=0.88,
        ),
        "rope": make_pbr_mat("Mat_Tent_Rope", (0.12, 0.10, 0.08), roughness=0.85),
        "wood_counter": make_pbr_mat(
            "Mat_Counter_Wood",
            (0.26, 0.15, 0.08),
            roughness=0.52,
            coat_weight=0.25,
            coat_roughness=0.25,
        ),
        "wood_dark": make_pbr_mat("Mat_Wood_Dark", (0.14, 0.08, 0.045), roughness=0.62),
        "steel_top": make_pbr_mat(
            "Mat_Counter_Steel",
            (0.68, 0.70, 0.72),
            roughness=0.22,
            metallic=0.92,
            coat_weight=0.35,
            coat_roughness=0.12,
        ),
        "bulb_emissive": make_pbr_mat(
            "Mat_Bulb_Emissive",
            (1.0, 0.92, 0.72),
            roughness=0.1,
            emission_color=(1.0, 0.82, 0.44),
            emission_strength=14.0,
        ),
        "bulb_shade": make_pbr_mat(
            "Mat_Bulb_Shade",
            (0.06, 0.12, 0.09),
            roughness=0.26,
            metallic=0.65,
            double_sided=True,
        ),
        "cord": make_pbr_mat("Mat_Bulb_Cord", (0.04, 0.04, 0.045), roughness=0.65),
        "brass": make_pbr_mat("Mat_Brass", (0.72, 0.54, 0.22), roughness=0.28, metallic=0.9),
        "lantern_glow": make_pbr_mat(
            "Mat_Lantern_Glow",
            (1.0, 0.86, 0.64),
            roughness=0.35,
            emission_color=(1.0, 0.45, 0.14),
            emission_strength=5.5,
        ),
        "lantern_cap": make_pbr_mat("Mat_Lantern_Cap", (0.08, 0.04, 0.03), roughness=0.45, metallic=0.3),
        "menu_board": make_pbr_mat("Mat_Menu_Board", (0.86, 0.78, 0.62), roughness=0.68),
        "menu_ink": make_pbr_mat("Mat_Menu_Ink", (0.12, 0.09, 0.07), roughness=0.75),
    }

    # Tent envelope dimensions (Three.js coords)
    half_w = 1.66
    z_front = 0.85
    z_back = -2.15
    y_eave = 2.12
    y_ridge = 2.66
    r_pipe = 0.022

    # 1. Galvanized steel pipe frame
    z_posts = [z_back, (z_back + z_front) * 0.5, z_front]
    for xi, sx in enumerate((-half_w, half_w)):
        for zi, zp in enumerate(z_posts):
            add_pipe(f"Frame_Post_{xi}_{zi}", (sx, 0.0, zp), (sx, y_eave, zp), r_pipe, mat=mats["frame_steel"])
            # Ground foot plate
            add_box(f"Frame_Foot_{xi}_{zi}", (sx, 0.01, zp), (0.09, 0.02, 0.09), mat=mats["frame_steel"])
        # Side eave beam
        add_pipe(f"Frame_Eave_{xi}", (sx, y_eave, z_back - 0.06), (sx, y_eave, z_front + 0.08), r_pipe, mat=mats["frame_steel"])
        # Lower horizontal stabilizer bar along side
        add_pipe(f"Frame_LowBar_{xi}", (sx, 0.18, z_back), (sx, 0.18, z_front), r_pipe * 0.82, mat=mats["frame_steel"])

    # Ridge beam & cross rafters
    add_pipe("Frame_Ridge", (0.0, y_ridge, z_back - 0.08), (0.0, y_ridge, z_front + 0.10), r_pipe * 1.1, mat=mats["frame_steel"])
    for zi, zp in enumerate(z_posts):
        add_pipe(f"Frame_RafterL_{zi}", (-half_w, y_eave, zp), (0.0, y_ridge, zp), r_pipe * 0.9, mat=mats["frame_steel"])
        add_pipe(f"Frame_RafterR_{zi}", (half_w, y_eave, zp), (0.0, y_ridge, zp), r_pipe * 0.9, mat=mats["frame_steel"])
        # Horizontal tie beam
        if zi < 2:
            add_pipe(f"Frame_Tie_{zi}", (-half_w, y_eave, zp), (half_w, y_eave, zp), r_pipe * 0.85, mat=mats["frame_steel"])

    # Front header bar (high enough for clear view inside)
    add_pipe("Frame_FrontHeader", (-half_w, y_eave, z_front), (half_w, y_eave, z_front), r_pipe, mat=mats["frame_steel"])
    add_pipe("Frame_BackHeader", (-half_w, y_eave, z_back), (half_w, y_eave, z_back), r_pipe, mat=mats["frame_steel"])

    # 2. Draped Orange Vinyl Roof Canopy (with natural sag between rafters)
    def roof_point(u, v):
        # u in [0, 1] across width (-half_w - overhang .. +half_w + overhang)
        # v in [0, 1] along depth (z_back - 0.08 .. z_front + 0.12)
        x = (-half_w - 0.08) + u * (2.0 * half_w + 0.16)
        z = (z_back - 0.08) + v * (z_front - z_back + 0.20)
        frac = abs(x) / (half_w + 0.08)
        # Slightly arched gable roof profile
        y_base = y_ridge - (y_ridge - y_eave) * (frac ** 1.12)
        # Subtle fabric sag between the 3 rafters (at v ~ 0.03, 0.5, 0.96)
        span_sag = math.sin(v * math.tau) ** 2
        mid_slope = math.sin(min(1.0, frac) * math.pi)
        sag = 0.042 * span_sag * mid_slope
        return (x, y_base - sag + 0.025, z)

    build_grid_mesh("Tent_Roof_Tarp", 28, 22, roof_point, mats["tarp_orange"], smooth=True)

    # Scalloped front valance flap hanging slightly from front roof edge
    def front_valance_point(u, v):
        x = (-half_w - 0.06) + u * (2.0 * half_w + 0.12)
        frac = abs(x) / (half_w + 0.06)
        y_top = y_ridge - (y_ridge - y_eave) * (frac ** 1.12) + 0.02
        # Drop down to y_eave + subtle drape
        y_bot = y_eave - 0.06 - 0.025 * math.sin(u * math.pi * 6.0)
        y = y_top * (1.0 - v) + y_bot * v
        z = z_front + 0.12 - 0.02 * v + 0.012 * math.sin(u * math.pi * 5.0) * v
        return (x, y, z)

    build_grid_mesh("Tent_Front_Gable", 24, 6, front_valance_point, mats["tarp_orange"], smooth=True)

    # Rolled-up front entrance vinyl curtain tied under front header
    add_cylinder(
        "Tent_FrontRoll",
        (0.0, y_eave - 0.085, z_front + 0.05),
        0.068,
        0.068,
        half_w * 2.0 - 0.14,
        segments=16,
        mat=mats["tarp_trim"],
        rot=(0.0, 0.0, math.pi * 0.5),
    )
    for sx in (-1.15, 0.0, 1.15):
        add_cylinder(
            f"Tent_Strap_{sx:.1f}",
            (sx, y_eave - 0.06, z_front + 0.045),
            0.075,
            0.075,
            0.024,
            segments=12,
            mat=mats["rope"],
            rot=(0.0, 0.0, math.pi * 0.5),
        )

    # 3. Back Tarp Wall (full height with subtle vertical drapery ripples)
    def back_wall_point(u, v):
        x = -half_w + u * (2.0 * half_w)
        frac = abs(x) / half_w
        y_top = y_ridge - (y_ridge - y_eave) * (frac ** 1.12) + 0.015
        y = 0.02 + v * (y_top - 0.02)
        ripple = 0.028 * math.sin(u * math.pi * 7.0) * (1.0 - v * 0.6)
        return (x, y, z_back - 0.03 + ripple)

    build_grid_mesh("Tent_Back_Tarp", 24, 14, back_wall_point, mats["tarp_orange"], smooth=True)

    # 4. Left & Right Tarp Walls (orange upper & lower skirts + clear vinyl window band in middle)
    for side, sname in ((-1, "Left"), (1, "Right")):
        x_base = side * (half_w + 0.022)

        def make_side_fn(y0, y1, wave_amp):
            def fn(u, v):
                z = z_back + u * (z_front - z_back)
                y = y0 + v * (y1 - y0)
                ripple = side * wave_amp * math.sin(u * math.pi * 6.0 + side * 0.5) * math.sin(v * math.pi)
                return (x_base + ripple, y, z)
            return fn

        # Lower orange skirt (y = 0.02 .. 0.96)
        build_grid_mesh(f"Tent_Side{sname}_Low", 18, 6, make_side_fn(0.02, 0.96, 0.022), mats["tarp_orange"], smooth=True)
        # Clear vinyl rain window strip (y = 0.96 .. 1.68)
        build_grid_mesh(f"Tent_Side{sname}_Win", 14, 5, make_side_fn(0.96, 1.68, 0.012), mats["clear_vinyl"], smooth=True)
        # Upper orange fascia (y = 1.68 .. y_eave + 0.03)
        build_grid_mesh(f"Tent_Side{sname}_Top", 18, 5, make_side_fn(1.68, y_eave + 0.03, 0.016), mats["tarp_orange"], smooth=True)
        # Vertical orange edge trim strips at front and back of window
        for tz, tlabel in ((z_front - 0.08, "F"), (z_back + 0.08, "B")):
            add_box(f"Tent_Side{sname}_Trim{tlabel}", (x_base + side * 0.004, 1.32, tz), (0.015, 0.74, 0.16), mat=mats["tarp_trim"])

    # 5. Wooden & Stainless Steel Counter (z = -0.35, top at y = 0.88)
    counter_y = 0.88
    counter_z = -0.35
    counter_w = 2.52
    counter_d = 0.62

    # Main wood cabinet body
    add_box("Counter_Body", (0.0, counter_y * 0.5 - 0.02, counter_z), (counter_w - 0.06, counter_y - 0.04, counter_d - 0.08), mat=mats["wood_counter"], bevel=0.008)
    # Front decorative vertical wooden slats
    for si in range(-7, 8):
        add_box(
            f"Counter_Slat_{si}",
            (si * 0.16, 0.44, counter_z + counter_d * 0.5 - 0.03),
            (0.025, 0.82, 0.025),
            mat=mats["wood_dark"],
            bevel=0.003,
        )
    # Brushed stainless steel countertop with rolled front edge
    add_box("Counter_TopSteel", (0.0, counter_y - 0.018, counter_z), (counter_w, 0.036, counter_d), mat=mats["steel_top"], bevel=0.008)
    # Subtle sneeze-guard / lip on the left/right ends
    add_box("Counter_BackLip", (0.0, counter_y + 0.02, counter_z - counter_d * 0.5 + 0.015), (counter_w, 0.04, 0.02), mat=mats["steel_top"])
    # Metal footrest bar along the front
    add_pipe("Counter_Footrest", (-1.18, 0.20, counter_z + counter_d * 0.5 + 0.06), (1.18, 0.20, counter_z + counter_d * 0.5 + 0.06), 0.015, mat=mats["frame_steel"])
    for fx in (-1.05, 0.0, 1.05):
        add_pipe(f"Counter_FootBrk_{fx:.1f}", (fx, 0.20, counter_z + counter_d * 0.5 - 0.04), (fx, 0.20, counter_z + counter_d * 0.5 + 0.06), 0.012, mat=mats["frame_steel"])

    # Back prep table inside tent (z = -1.68) for silhouette depth
    add_box("PrepTable_Top", (-0.15, 0.82, -1.68), (2.25, 0.04, 0.48), mat=mats["wood_counter"], bevel=0.006)
    for lx in (-1.20, 0.90):
        for lz in (-1.88, -1.48):
            add_box(f"PrepTable_Leg_{lx:.1f}_{lz:.1f}", (lx, 0.41, lz), (0.05, 0.82, 0.05), mat=mats["wood_dark"])
    # Lower storage shelf
    add_box("PrepTable_Shelf", (-0.15, 0.28, -1.68), (2.15, 0.03, 0.42), mat=mats["wood_dark"])

    # Hanging wooden menu board on back wall inside tent
    add_box("Menu_Board", (-0.82, 1.62, -1.96), (0.76, 0.48, 0.025), mat=mats["menu_board"], bevel=0.005)
    add_box("Menu_FrameTop", (-0.82, 1.86, -1.95), (0.80, 0.03, 0.035), mat=mats["wood_dark"])
    add_box("Menu_FrameBot", (-0.82, 1.38, -1.95), (0.80, 0.03, 0.035), mat=mats["wood_dark"])
    # Stylized painted menu rows (abstracted calligraphic bars)
    for mi in range(5):
        mx = -1.10 + mi * 0.14
        add_box(f"Menu_Col_{mi}", (mx, 1.62, -1.944), (0.026, 0.30, 0.008), mat=mats["menu_ink"])

    # 6. Primary Hanging Incandescent Bulb over the counter (0.0, 1.88, -0.26)
    bx, by, bz = 0.0, 1.88, -0.26
    add_pipe("Tent_Bulb_Cord", (bx, y_ridge, bz), (bx, by + 0.11, bz), 0.006, segments=8, mat=mats["cord"])
    # Conical enameled shade (open bottom)
    add_cylinder(
        "Tent_Bulb_Shade",
        (bx, by + 0.075, bz),
        0.165,
        0.038,
        0.095,
        segments=24,
        mat=mats["bulb_shade"],
        cap_ends=False,
    )
    add_cylinder("Tent_Bulb_Socket", (bx, by + 0.09, bz), 0.026, 0.024, 0.055, segments=14, mat=mats["brass"])
    add_sphere("Tent_Bulb_Glass", (bx, by, bz), 0.048, u_segs=20, v_segs=14, mat=mats["bulb_emissive"], scale=(1.0, 1.22, 1.0))

    # Secondary warm interior bulb near back prep area
    bx2, by2, bz2 = -0.62, 2.02, -1.25
    add_pipe("Tent_Bulb2_Cord", (bx2, y_ridge - 0.15, bz2), (bx2, by2 + 0.08, bz2), 0.005, segments=8, mat=mats["cord"])
    add_cylinder("Tent_Bulb2_Socket", (bx2, by2 + 0.055, bz2), 0.022, 0.022, 0.045, segments=12, mat=mats["brass"])
    add_sphere("Tent_Bulb2_Glass", (bx2, by2, bz2), 0.040, u_segs=16, v_segs=12, mat=mats["bulb_emissive"], scale=(1.0, 1.18, 1.0))

    # 7. Traditional hanging glowing lantern at front-right eave (1.60, 1.84, 0.85)
    lx, ly, lz = 1.60, 1.82, 0.86
    add_pipe("Lantern_Cord", (lx, y_eave, lz), (lx, ly + 0.19, lz), 0.005, segments=8, mat=mats["cord"])
    add_cylinder("Lantern_CapTop", (lx, ly + 0.17, lz), 0.085, 0.075, 0.032, segments=18, mat=mats["lantern_cap"])
    add_cylinder("Lantern_Body", (lx, ly, lz), 0.115, 0.115, 0.31, segments=20, mat=mats["lantern_glow"])
    add_cylinder("Lantern_CapBot", (lx, ly - 0.17, lz), 0.075, 0.085, 0.032, segments=18, mat=mats["lantern_cap"])
    # Subtle dark decorative ribs around lantern
    for ry in (-0.09, 0.0, 0.09):
        add_cylinder(f"Lantern_Rib_{ry:.2f}", (lx, ly + ry, lz), 0.118, 0.118, 0.008, segments=20, mat=mats["lantern_cap"])

    out_path = os.path.join(os.path.dirname(SCRIPT_DIR), "assets", "tent.glb")
    export_glb(out_path, expected_bounds=((-2.1, -0.1, -2.5), (2.1, 3.0, 1.3), 0.4))


if __name__ == "__main__":
    build_tent()
