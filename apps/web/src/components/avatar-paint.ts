import type { AvatarDefinition } from "@repo/shared/avatar";
import { closeEyesOn } from "./avatar-eyes";

export type Look = {
	definition: AvatarDefinition;
	color: string;
	material: "flat" | "fluffy" | "glass";
};

// Loaded on first live avatar; fluffy and glass only when one uses them.
export const dom = () => import("open-bot-avatar/dom");

export const materials = {
	fluffy: () =>
		import("open-bot-avatar/materials/fluffy").then((m) => m.fluffy),
	glass: () => import("open-bot-avatar/materials/glass").then((m) => m.glass),
};

// Fluffy and glass paint on a canvas, not SVG: lists get one painted frame per face as an image,
// so no list row keeps a WebGL canvas open. Cached by shape, color, material, mood and sleep.
async function paint(look: Look, mood: "happy" | undefined, eyeColor?: string) {
	// The library paints on animation frames, which a background tab doesn't run: wait until shown.
	if (document.hidden)
		await new Promise<void>((r) => {
			const shown = () => {
				if (document.hidden) return;
				document.removeEventListener("visibilitychange", shown);
				r();
			};
			document.addEventListener("visibilitychange", shown);
		});
	const [{ mountAvatar }, material] = await Promise.all([
		dom(),
		materials[look.material as "fluffy" | "glass"](),
	]);
	const el = document.createElement("div");
	el.style.cssText =
		"position:fixed;left:-9999px;top:0;width:96px;height:96px;pointer-events:none";
	document.body.append(el);
	const m = mountAvatar(el, {
		definition: look.definition,
		color: look.color,
		material,
		still: true,
		mood: mood ?? "neutral",
		lookAt: FRONT,
		...(eyeColor ? { eyeColor } : {}),
	});
	try {
		// The canvas is painted after a frame or two; copy it before the mount is destroyed.
		for (let i = 0; i < 20; i++) {
			await new Promise((r) => requestAnimationFrame(r));
			const c = el.querySelector("canvas");
			if (c?.width && i >= 2) {
				const copy = document.createElement("canvas");
				copy.width = c.width;
				copy.height = c.height;
				copy.getContext("2d")?.drawImage(c, 0, 0);
				return copy;
			}
		}
		return null;
	} finally {
		m.destroy();
		el.remove();
	}
}

const painted = new Map<string, Promise<string | null>>();

export function materialStill(look: Look, mood?: "happy", asleep = false) {
	const key = `${look.definition.id}:${look.definition.body.path.length}:${look.color}:${look.material}:${mood ?? ""}:${asleep}`;
	let p = painted.get(key);
	if (!p) {
		p = (async () => {
			try {
				if (!asleep)
					return (await paint(look, mood))?.toDataURL("image/png") ?? null;
				const open = await paint(look, undefined);
				const shut = await paint(look, undefined, look.color);
				if (!open || !shut) return null;
				closeEyesOn(open, shut);
				return shut.toDataURL("image/png");
			} catch {
				return null;
			}
		})();
		painted.set(key, p);
		// A failed paint is not kept: the next render tries again.
		void p.then((url) => {
			if (!url) painted.delete(key);
		});
	}
	return p;
}

export const FRONT = { x: 0, y: 0 };
