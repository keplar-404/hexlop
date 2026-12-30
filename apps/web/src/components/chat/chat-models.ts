import type { Effort } from "@repo/shared/effort-names";
import {
	defaultModelId,
	isPlatformImageId,
	mediaModels,
	videoModelId,
	visionModels,
} from "@repo/shared/models";
import { models } from "@repo/shared/models-list";
import { useState } from "react";
import { useStored } from "@/components/chat/chat-session";
import { MODES } from "@/components/chat/chat-view";
import { defaultMode } from "@/components/chat/pickers";
import { modelIn, useOwnModels } from "@/lib/providers";

// The prompt bar's picks, kept per browser: model, reasoning, vision/image/video models, mode.
export function useChatModels() {
	const [model, setModel] = useStored(
		"hexlop.model",
		defaultModelId,
		(v) => v.startsWith("byok:") || models.some((m) => m.id === v),
	);
	const own = useOwnModels();
	const [effort, setEffort] = useState<Effort>();
	const [vision, setVision] = useStored(
		"hexlop.vision",
		visionModels[0].id,
		(v) => visionModels.some((m) => m.id === v) || v.startsWith("byok:"),
	);
	const [image, setImage] = useStored(
		"hexlop.image",
		mediaModels.image[0].id,
		// The server checks a your-key pick again (parseMediaRef).
		(v) => v.startsWith("byok:") || isPlatformImageId(v),
	);
	const [video, setVideo] = useStored(
		"hexlop.video",
		mediaModels.video[0].id,
		(v) => videoModelId.safeParse(v).success || v.startsWith("byok:"),
	);
	const current = modelIn(own, model);
	const textOnly = current.vision === false;
	const [mode, setMode] = useStored("hexlop.mode", defaultMode, (v) =>
		MODES.includes(v),
	);
	return {
		model,
		setModel,
		own,
		effort,
		setEffort,
		vision,
		setVision,
		image,
		setImage,
		video,
		setVideo,
		current,
		textOnly,
		mode,
		setMode,
	};
}
