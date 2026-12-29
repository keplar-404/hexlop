#!/bin/bash
# STEAM=1 in front adds the steam of steam.json (bake it first). It costs one more small render.
# look_test.sh NAME [WIDTH=960] [SPP=24] [FRAME=120]: one small frame through the WHOLE chain (assemble, camera, sunmap, beauty, haze, grade) -> out/NAME.png
# preview.sh shows no haze and no grade, so use this for anything that depends on fog, shafts or look.json. Add KEEP=1 to regrade the last render after editing look.json.
cd "$(dirname "$0")"; . ./env.sh; N=$1; W=${2:-960}; S=${3:-24}; F=${4:-120}; D=out/look_$W; [ -n "$N" ] || { echo "usage: look_test.sh NAME [WIDTH] [SPP] [FRAME]"; exit 2; }; mkdir -p out
if [ -z "$KEEP" ]; then rm -rf "$D"; ./assemble.sh out/look.blend || exit 3; ( lock; "$BLENDER" -b --factory-startup --python pipeline/cam_export.py >/dev/null 2>&1 ); ./pass.sh out/look.blend sunmap --w 4096 --out $D/sun; ./pass.sh out/look.blend beauty --w $W --spp $S --min 8 --frames $F --out $D/b; [ -z "$STEAM" ] || ./pass.sh out/look.blend steam --w $W --spp 24 --frames $F --out $D/s || exit 4; fi
"$PYTHON" pipeline/comp.py $D/b $D/c --sun $D/sun $([ -n "$STEAM" ] && echo "--steam $D/s" || echo --nosteam) --frames $F --bits 8 --force && cp $D/c/comp_$(printf %04d $F).png out/$N.png && echo "out/$N.png"
