// The live view: a screen as H.264 video. VNC draws at most one picture per round trip to the computer
// (3 a second from far away); video keeps coming, 60 a second.
export const VIDEO_PATH = "/usr/local/bin/hexlop-video";

// Who may watch: the socket is its Linux user's alone, and websockify (root) checks the stream token.
export const videoSocket = (user: string) => `/home/${user}/.hexlop-video`;

// Run with DISPLAY and HOME set. One encoder per viewer, started when they connect and gone when they
// leave, so an unwatched screen costs nothing. `aud=1` marks where each picture starts (live-video.ts).
// ponytail: one quality for everyone; on a link under ~4 Mbit/s the picture falls behind, add a lower one then.
export const VIDEO = `#!/bin/bash
if [ "\${1:-}" = send ]; then
	exec nice -n 5 ffmpeg -loglevel error -f x11grab -framerate 60 -i "$DISPLAY" -vsync passthrough \\
		-c:v libx264 -preset ultrafast -tune zerolatency -pix_fmt yuv420p -crf 24 -maxrate 4M -bufsize 1M \\
		-g 600 -x264-params aud=1 -f h264 - 2>/dev/null
fi
exec socat "UNIX-LISTEN:$HOME/.hexlop-video,fork,unlink-early,mode=600,max-children=4" "EXEC:${VIDEO_PATH} send"
`;
