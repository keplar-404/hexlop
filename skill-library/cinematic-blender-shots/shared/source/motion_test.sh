#!/bin/bash
# low-res draft of the whole move, in chunks so other jobs can use the render lock in between
cd "$(dirname "$0")"; N=${FRAMES:-$(sed -n 's/.*"frames": *\([0-9]*\).*/\1/p' shot.json 2>/dev/null | head -1)}; N=${N:-240}; for a in $(seq 1 24 $N); do ./pass.sh $1 beauty --w 1280 --spp 12 --min 8 --frames $a-$((a+23<N?a+23:N)) --out out/mt_b; done; echo MOTION DONE
