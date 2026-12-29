#!/bin/bash
# Resumable progressive final render:  render_all.sh WIDTH SPP PASS [extra render_pass args]
# The number of frames comes from FRAMES, else from shot.json, else 240. NO_STEAM=1 skips the separate steam pass.
# Safe to stop and start again: finished frames are skipped. Each PASS uses a new noise seed; passes are averaged before denoising.
cd "$(dirname "$0")"; . ./env.sh; N=${FRAMES:-$(sed -n 's/.*"frames": *\([0-9]*\).*/\1/p' shot.json 2>/dev/null | head -1)}; N=${N:-240}; W=$1; SPP=$2; P=$3; shift 3; mkdir -p render; LOG=render/log_p$P.txt
lock
run(){ n=0; until [ $n -ge 8 ]; do awake "$BLENDER" -b cinematic_city.blend --python-exit-code 4 --python render_pass.py -- "$@" 2>&1 | grep --line-buffered -E 'FRAME|PASS DONE|Error|rror:|Traceback|emory' >> $LOG
  [ ${PIPESTATUS[0]} -eq 0 ] && return 0; n=$((n+1)); echo "RETRY $n $* $(date)" >> $LOG; sleep 30; done; echo "GAVE UP $* $(date)" >> $LOG; G=1; }
beauty(){ run beauty --w $W --spp $SPP --min 16 --seed $((P*1000+7)) --frames $1 --compact --out render/beauty_w${W}_p$P "${X[@]}"; }
X=("$@"); echo "START w$W spp$SPP pass$P $* $(date)" >> $LOG
beauty 1-$N:8; beauty 5-$N:8
[ -n "$NO_STEAM" ] || [ -f render/steam/steam_$(printf %04d $N).exr ] || run steam --w 2560 --spp 56 --seed 3 --frames 1-$N --out render/steam
beauty 3-$N:4; beauty 2-$N:2
[ -z "$G" ] || { echo "FINISHED WITH GAPS pass$P $(date): some frames are missing, fix the error above and run the same command again" >> $LOG; exit 1; }
echo "ALL DONE pass$P $(date)" >> $LOG
