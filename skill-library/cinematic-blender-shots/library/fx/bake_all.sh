#!/bin/bash
# Bake the steam plumes (Mantaflow, CPU, about 30 minutes each on an M5). Writes fx/cache/v0 and v1.
cd "$(dirname "$0")/.."; . ./env.sh; mkdir -p fx/cache
for v in 0 1; do nice -n 15 "$BLENDER" -b --factory-startup --python fx/steam_sim.py -- $v 128 430 > fx/cache/bake_$v.log 2>&1; grep BAKED fx/cache/bake_$v.log; done
