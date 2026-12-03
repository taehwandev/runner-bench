#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BLENDER_BIN="${BLENDER_BIN:-$(command -v blender)}"

echo "Using Blender: $BLENDER_BIN"
"$BLENDER_BIN" -b --factory-startup --python "$SCRIPT_DIR/build_alley.py"
"$BLENDER_BIN" -b --factory-startup --python "$SCRIPT_DIR/build_tent.py"
"$BLENDER_BIN" -b --factory-startup --python "$SCRIPT_DIR/build_props.py"

ls -lh "$SCRIPT_DIR/../assets/"*.glb
