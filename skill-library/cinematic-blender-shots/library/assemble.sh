#!/bin/bash
# assemble.sh OUT.blend [scene.py args]: build the whole city from code
cd "$(dirname "$0")"; . ./env.sh; O=$1; shift; lock
"$BLENDER" -b --factory-startup --python-exit-code 4 --python scene.py -- "$@" --save "$O" 2>&1 | grep -E '^\[scene|SAVED|!!!|Error|Traceback|STUB|failed|File "'
