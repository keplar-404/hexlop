#!/bin/bash
# encode.sh COMP_DIR NAME : 16-bit PNG sequence -> master + delivery files
cd "$(dirname "$0")"; F=$(sed -n 's/.*"fps": *\([0-9.]*\).*/\1/p' shot.json 2>/dev/null); F=${FPS:-${F:-24}}          # frame rate: FPS=.., or shot.json, or 24
D=$1; N=$2; [ -n "$N" ] || { echo "usage: encode.sh COMP_DIR NAME"; exit 2; }
L=$(find "$D" -maxdepth 1 -name 'comp_*.png' 2>/dev/null | sed 's/.*comp_0*\([0-9]*\)\.png/\1/' | sort -n | tail -1); [ -n "$L" ] || { echo "no comp_*.png in $D"; exit 3; }
for i in $(seq 1 "$L"); do [ -f "$D/comp_$(printf %04d "$i").png" ] || { echo "STOPPED: frame $i is missing. ffmpeg would end the film there without a word. Grade it, then run this again"; exit 3; }; done; echo "encoding $L frames at $F a second"
mkdir -p delivery; I=(-framerate "$F" -start_number 1 -i "$D/comp_%04d.png"); H265="-c:v libx265 -crf 15 -preset slow"; ffmpeg -hide_banner -encoders 2>/dev/null | grep -q hevc_videotoolbox && H265="-c:v hevc_videotoolbox -profile:v main10 -b:v 160M"; C="-color_primaries bt709 -color_trc bt709 -colorspace bt709"
ffmpeg -v error -y "${I[@]}" -vf "scale=out_color_matrix=bt709,format=p010le" $H265 -tag:v hvc1 $C -movflags +faststart "delivery/${N}_FULLRES_hevc10.mp4" || exit 4
ffmpeg -v error -y "${I[@]}" -vf "scale=3840:-2:flags=lanczos:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -preset slow -crf 14 $C -movflags +faststart "delivery/${N}_4K_h264.mp4" || exit 4
for f in "delivery/${N}_"*; do ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration,pix_fmt -of csv=p=0 "$f"; ls -lh "$f" | awk '{print $5,$9}'; done
