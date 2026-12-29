#!/bin/bash
# Quick look at one or more asset modules. One Blender at a time: every preview waits its turn behind the lock.
cd "$(dirname "$0")"; . ./env.sh; lock 270
perl -e 'alarm shift; exec @ARGV' 420 "$BLENDER" -b --factory-startup --python-exit-code 3 --python tools_preview.py -- "$@" 2>&1 | grep -vE '^(Fra:|Saved|Time|Blender|$|.*DeprecationWarning|.*use_nodes)' | tail -40
