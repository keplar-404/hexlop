import * as THREE from "three";

// What the landing page's canvases share: fit the canvas, follow the pointer, draw only while on
// screen (Timer freezes while the tab is hidden), and free everything on leave.
export function runCanvas({
	canvas,
	renderer,
	reduced,
	resize,
	render,
	onMove,
	frame,
	parts,
}: {
	canvas: HTMLCanvasElement;
	renderer: THREE.WebGLRenderer;
	reduced: boolean;
	resize: (width: number, height: number) => void;
	render: () => void;
	// The pointer inside the canvas, 0 to 1 from its top left.
	onMove: (x: number, y: number) => void;
	frame: (elapsed: number, delta: number) => void;
	parts: { dispose: () => void }[];
}) {
	const fit = () => {
		const { width, height } = canvas.getBoundingClientRect();
		renderer.setSize(Math.max(1, width), Math.max(1, height), false);
		resize(width, height);
		render();
	};
	const ro = new ResizeObserver(fit);
	ro.observe(canvas);
	fit();

	const move = (e: PointerEvent) => {
		const r = canvas.getBoundingClientRect();
		onMove((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
	};
	window.addEventListener("pointermove", move, { passive: true });

	const timer = new THREE.Timer();
	timer.connect(document);
	let visible = false;
	const io = new IntersectionObserver(([e]) => {
		visible = e.isIntersecting;
	});
	io.observe(canvas);
	if (!reduced)
		renderer.setAnimationLoop(() => {
			if (!visible) return;
			timer.update();
			frame(timer.getElapsed(), timer.getDelta());
			render();
		});

	return () => {
		renderer.setAnimationLoop(null);
		window.removeEventListener("pointermove", move);
		ro.disconnect();
		io.disconnect();
		for (const p of [timer, ...parts, renderer]) p.dispose();
		renderer.forceContextLoss();
	};
}
