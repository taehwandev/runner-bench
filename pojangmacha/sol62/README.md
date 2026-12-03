# Last Light · 마지막 불빛

Serve this directory with `python3 -m http.server 8000` and open
`http://localhost:8000/`. The page loads Three.js 0.180.0 from jsDelivr.
The film runs for 30 seconds in a 9:16 frame. Start and Replay both begin at zero.

| Time | Camera |
| --- | --- |
| 0–10 s | Slow approach through the alley |
| 10–19 s | Counter-level slide past the pots and hanging bulb |
| 19–30 s | Low retreat through the rain |

`window.__scene` exposes the current shot name, time in seconds, and playback
status. `seek(seconds)` clamps to the film, pauses playback, and renders immediately.

## Rebuild the models

Run from this directory with Blender 5.3 on PATH.

```sh
blender --background --factory-startup --python tools/tent.py
blender --background --factory-startup --python tools/alley.py
```

The scripts place geometry in metres, with the ground at Y=0 and the alley
extending toward +Z in glTF. The canopy spans X ±1.85 and Z −3.45 to +0.3, with seating extending to +1.60.
The alley façades leave a six-metre passage. The scripts check model bounds
within 2 cm and combine meshes by material, with up to 150,000 triangles per export.
Lighting and steam use the exported `Bulb`, `StockSteam`, and `SkewerSteam` anchors.
The wet pavement, rain, haze, and lettering are generated in the browser.
