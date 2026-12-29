#!/bin/bash
# one-glance state of a long render
cd "$(dirname "$0")"; N=${FRAMES:-$(sed -n 's/.*"frames": *\([0-9]*\).*/\1/p' shot.json 2>/dev/null | head -1)}; N=${N:-240}; c(){ find "$1" -name "$2" 2>/dev/null | wc -l | tr -d ' '; }; date; command -v pmset >/dev/null && pmset -g batt | head -2 | tr '\n' ' ' && echo
pgrep -f render_all.sh >/dev/null && echo RENDER ALIVE || echo RENDER NOT RUNNING; pgrep -f follow.sh >/dev/null && echo GRADER ALIVE || echo GRADER NOT RUNNING
echo "beauty $(c render 'beauty_*.exr')/$N  steam $(c render/steam 'steam_*.exr')/$N  graded $(c render/final 'comp_*.png')/$N"; tail -5 render/log_p0.txt 2>/dev/null; grep -hE 'RETRY|GAVE|rror' render/log_*.txt 2>/dev/null | tail -3; df -h . | tail -1 | awk '{print $4" free"}'
