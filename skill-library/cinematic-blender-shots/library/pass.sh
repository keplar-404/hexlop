#!/bin/bash
# pass.sh FILE.blend <render_pass.py args>: one locked render job
cd "$(dirname "$0")"; . ./env.sh; O=$1; shift; lock
"$BLENDER" -b "$O" --python-exit-code 4 --python render_pass.py -- "$@" 2>&1 | grep -E 'FRAME|PASS DONE|Error|Traceback|File "|Saved'
