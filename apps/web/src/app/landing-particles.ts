// A field of glowing dots that rolls like a slow wave and lifts where the pointer is.
// One THREE.Points mesh, all motion in the vertex shader. Loaded on demand from landing-effects.tsx.
import * as THREE from "three";
import { runCanvas } from "./landing-canvas";

const vertexShader = /* glsl */ `
	uniform float uTime;
	uniform vec2 uPointer;
	uniform float uPixelRatio;
	varying float vLift;
	void main() {
		vec3 p = position;
		float wave = sin(p.x * 0.35 + uTime * 0.6) * 0.35 + cos(p.z * 0.45 + uTime * 0.4) * 0.35;
		float d = distance(p.xz, uPointer);
		float lift = exp(-d * d * 0.08) * 1.6;
		p.y += wave + lift;
		vLift = clamp(lift + wave * 0.4, 0.0, 1.0);
		vec4 mv = modelViewMatrix * vec4(p, 1.0);
		gl_Position = projectionMatrix * mv;
		gl_PointSize = (3.0 + vLift * 5.0) * uPixelRatio * (24.0 / -mv.z);
	}
`;

const fragmentShader = /* glsl */ `
	uniform vec3 uDim;
	uniform vec3 uHot;
	varying float vLift;
	void main() {
		float r = length(gl_PointCoord - 0.5);
		if (r > 0.5) discard;
		float a = smoothstep(0.5, 0.0, r);
		gl_FragColor = vec4(mix(uDim, uHot, vLift), a * (0.5 + vLift * 0.5));
	}
`;

export function mountParticles(canvas: HTMLCanvasElement, reduced: boolean) {
	const renderer = new THREE.WebGLRenderer({
		canvas,
		alpha: true,
		antialias: false,
		powerPreference: "low-power",
	});
	const ratio = Math.min(window.devicePixelRatio, 2);
	renderer.setPixelRatio(ratio);
	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
	camera.position.set(0, 7, 14);
	camera.lookAt(0, 0, 0);

	// ponytail: 90×40 dots is enough to read as a field; raise for bigger screens if it looks sparse.
	const cols = 90;
	const rows = 40;
	const pos = new Float32Array(cols * rows * 3);
	for (let i = 0; i < cols * rows; i++) {
		pos[i * 3] = ((i % cols) / (cols - 1) - 0.5) * 36;
		pos[i * 3 + 2] = (Math.floor(i / cols) / (rows - 1) - 0.5) * 16;
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
	const pointer = new THREE.Vector2(0, 0);
	const target = new THREE.Vector2(0, 0);
	const uniforms = {
		uTime: { value: 0 },
		uPointer: { value: pointer },
		uPixelRatio: { value: ratio },
		uDim: { value: new THREE.Color("#71717a") },
		uHot: { value: new THREE.Color("#f97316") },
	};
	const material = new THREE.ShaderMaterial({
		uniforms,
		vertexShader,
		fragmentShader,
		transparent: true,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
	});
	scene.add(new THREE.Points(geometry, material));

	// Pointer → the point it hits on the y=0 plane.
	const ray = new THREE.Raycaster();
	const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
	const hit = new THREE.Vector3();
	const ndc = new THREE.Vector2();
	return runCanvas({
		canvas,
		renderer,
		reduced,
		resize: (width, height) => {
			camera.aspect = width / Math.max(1, height);
			camera.updateProjectionMatrix();
		},
		render: () => renderer.render(scene, camera),
		onMove: (x, y) => {
			ndc.set(x * 2 - 1, 1 - y * 2);
			ray.setFromCamera(ndc, camera);
			if (ray.ray.intersectPlane(plane, hit)) target.set(hit.x, hit.z);
		},
		frame: (elapsed, delta) => {
			uniforms.uTime.value = elapsed;
			pointer.lerp(target, Math.min(1, delta * 4));
		},
		parts: [geometry, material],
	});
}
