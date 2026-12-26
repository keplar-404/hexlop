// What runs on the computer to give an agent ears and a voice. Each agent's Linux user has its own
// sound server: Chrome plays into `speaker`, which we listen to, and hears `voice` as its microphone.
// Chrome looks for a sound server once: if a page was open before ours ran, its sound process starts anew.
export const SOUND_ON = `pulseaudio --check 2>/dev/null || pulseaudio --start --exit-idle-time=-1
if ! pactl list short sinks | grep -qw voice; then
	pactl load-module module-null-sink sink_name=speaker >/dev/null
	pactl load-module module-null-sink sink_name=voice >/dev/null
	pactl load-module module-remap-source source_name=microphone master=voice.monitor source_properties=device.description=Microphone >/dev/null
	pkill -u "$USER" -f '[a]udio.mojom.AudioService' || true
fi
pactl set-default-sink speaker && pactl set-default-source microphone`;

// The live line: what Chrome plays goes out as base64 lines (0.1 s each, 16 kHz); base64 lines that
// come in (24 kHz) are said, and "stop" cuts the voice off at once. It ends when its input closes.
export const LINE = `import base64, collections, subprocess, sys, threading
todo, ready = collections.deque(), threading.Condition()

def mouth():
    return subprocess.Popen(["pacat", "-d", "voice", "--rate=24000", "--channels=1", "--format=s16le", "--latency-msec=60"], stdin=subprocess.PIPE)

out = mouth()

def speak():
    while True:
        with ready:
            while not todo:
                ready.wait()
            piece = todo.popleft()
        try:
            out.stdin.write(piece)
            out.stdin.flush()
        except (BrokenPipeError, ValueError):
            pass  # cut off by "stop"

ears = subprocess.Popen(["parec", "-d", "speaker.monitor", "--rate=16000", "--channels=1", "--format=s16le", "--latency-msec=50"], stdout=subprocess.PIPE)

def hear():
    while piece := ears.stdout.read(3200):
        print(base64.b64encode(piece).decode(), flush=True)

for job in (speak, hear):
    threading.Thread(target=job, daemon=True).start()
for line in sys.stdin:
    with ready:
        if line.strip() == "stop":
            todo.clear()
            out.kill()
            out = mouth()
        else:
            sound = base64.b64decode(line)
            todo.extend(sound[i:i + 4800] for i in range(0, len(sound), 4800))
            ready.notify()
ears.kill()
out.kill()
`;
