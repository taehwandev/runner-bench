#!/bin/sh
# Rebuild the .glb assets from the Blender scripts (Blender 5.x on PATH).
set -e
cd "$(dirname "$0")"
blender --background --factory-startup --python blender/build_alley.py
blender --background --factory-startup --python blender/build_tent.py
