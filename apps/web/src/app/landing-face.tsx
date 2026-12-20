"use client";

import { galleryShape } from "@repo/shared/avatar";
import { AvatarView } from "@/components/bot-avatar";

// The app's own agent faces (open-bot-avatar), flat. `live` follows the cursor like in the app.
export function Face({
	shape,
	color,
	size,
	live = false,
}: {
	shape: string;
	color: string;
	size: number;
	live?: boolean;
}) {
	const definition = galleryShape(shape);
	if (!definition) return null;
	return (
		<AvatarView
			look={{ definition, color, material: "flat" }}
			size={size}
			live={live}
		/>
	);
}
