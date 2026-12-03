# Pojangmacha scene contract

Source of truth: `blender/build_scene.py`. It rebuilds `models/scene.glb` from an empty file.

```text
blender -b --factory-startup --python blender/build_scene.py -- .
```

Units are metres. Blender is Z-up; the glTF export converts to Y-up.
Blender `(x, y, z)` becomes glTF `(x, z, -y)`.

The alley runs along Blender +Y, which is glTF −Z. The tent opens toward the
street (Blender −Y, glTF +Z). The ground plane is y = 0 in glTF. World origin
is the alley mouth at ground level.

Code binds these object names:

- `Anchor_Bulb`, `Anchor_Steam_0` … `Anchor_Steam_2`, `Anchor_Lantern`
- `Puddle_0` … puddle meshes (flat, normal +Y after export)
- materials: `Ground`, `Wall`, `TarpOuter`, `TarpInner`, `Filament`, `BulbGlass`,
  `Metal`, `Pot`, `BrothRed`, `BrothBrown`, `BrothPale`, `Plastic`, `Neon`,
  `WindowWarm`, `WindowCool`, `Wood`, `StoolRed`, `StoolBlue`, `StoolIvory`

Anchors the script must hit (glTF metres, 2 cm tolerance):

- bulb `(0.46, 1.66, -10.70)`
- steam `(± pots) y = 1.05`, z = `-11.62`
- lantern `(-1.05, 2.05, -1.30)`

Bounds: alley floor about 16.5 m long and 4.4 m wide; tent footprint about
2.24 m by 3.4 m; tent peak under 2.4 m. Triangle budget: 5 000–120 000.
No textures. No brands.
