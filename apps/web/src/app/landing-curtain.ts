// The grainy orange light curtain (hero and final card), drawn by three.js on the GPU.
// One fullscreen plane, one fragment shader: drifting vertical light folds, a glow that leans
// toward the pointer, film grain. Loaded on demand from landing-effects.tsx.
import * as THREE from "three";
import { runCanvas } from "./landing-canvas";

const vertexShader = /* glsl */ `
	varying vec2 vUv;
	void main() {
		vUv = uv;
		gl_Position = vec4(position.xy, 0.0, 1.0);
	}
`;

const fragmentShader = /* glsl */ `
	uniform float uTime;
	uniform vec2 uPointer;
	uniform vec2 uSize;
	uniform vec3 uCream;
	uniform vec3 uAmber;
	uniform vec3 uOrange;
	uniform vec3 uRust;
	uniform vec3 uBlack;
	varying vec2 vUv;

	float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
	float noise(float x) { float i = floor(x); float f = fract(x); return mix(hash(vec2(i, 0.0)), hash(vec2(i + 1.0, 0.0)), smoothstep(0.0, 1.0, f)); }

	void main() {
		float y = 1.0 - vUv.y; // 0 at the top
		// Base: cream at the top, through amber and orange, to black at the bottom.
		vec3 col = mix(uCream, uAmber, smoothstep(0.0, 0.42, y));
		col = mix(col, uOrange, smoothstep(0.32, 0.7, y));
		col = mix(col, uRust, smoothstep(0.66, 0.88, y));
		col = mix(col, uBlack, smoothstep(0.84, 1.0, y));

		// Curtain folds: layered noise across x that slowly drifts; light streaks and dark folds.
		float aspect = uSize.x / max(uSize.y, 1.0);
		float x = vUv.x * aspect;
		float folds = noise(x * 9.0 + uTime * 0.12) * 0.6 + noise(x * 23.0 - uTime * 0.2) * 0.4;
		float streak = smoothstep(0.55, 0.95, folds);
		float shade = smoothstep(0.45, 0.05, folds);
		float fade = smoothstep(1.0, 0.25, y); // streaks die out toward the floor
		col += vec3(1.0, 0.93, 0.85) * streak * 0.28 * fade;
		col *= 1.0 - shade * 0.18 * smoothstep(0.15, 0.6, y);

		// A warm glow that leans toward the pointer.
		vec2 p = vec2(vUv.x * aspect, vUv.y);
		vec2 g = vec2(uPointer.x * aspect, uPointer.y);
		float glow = exp(-distance(p, g) * 2.6);
		col += uOrange * glow * 0.22;

		// Film grain that moves every frame.
		float grain = hash(vUv * uSize + fract(uTime * 7.0) * 100.0) - 0.5;
		col += grain * 0.045;

		gl_FragColor = vec4(col, 1.0);
		#include <tonemapping_fragment>
		#include <colorspace_fragment>
	}
`;

export function mountCurtain(canvas: HTMLCanvasElement, reduced: boolean) {
	const renderer = new THREE.WebGLRenderer({
		canvas,
		antialias: false,
		powerPreference: "low-power",
	});
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	const scene = new THREE.Scene();
	const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
	const pointer = new THREE.Vector2(0.5, 0.35);
	const target = new THREE.Vector2(0.5, 0.35);
	const uniforms = {
		uTime: { value: 0 },
		uPointer: { value: pointer },
		uSize: { value: new THREE.Vector2(1, 1) },
		uCream: { value: new THREE.Color("#ffedd5") },
		uAmber: { value: new THREE.Color("#fdba74") },
		uOrange: { value: new THREE.Color("#f97316") },
		uRust: { value: new THREE.Color("#9a3412") },
		uBlack: { value: new THREE.Color("#090909") },
	};
	const geometry = new THREE.PlaneGeometry(2, 2);
	const material = new THREE.ShaderMaterial({
		uniforms,
		vertexShader,
		fragmentShader,
	});
	scene.add(new THREE.Mesh(geometry, material));

	return runCanvas({
		canvas,
		renderer,
		reduced,
		resize: (width, height) => uniforms.uSize.value.set(width, height),
		render: () => renderer.render(scene, camera),
		onMove: (x, y) => target.set(x, 1 - y),
		frame: (elapsed, delta) => {
			uniforms.uTime.value = elapsed;
			pointer.lerp(target, Math.min(1, delta * 3));
		},
		parts: [geometry, material],
	});
}
