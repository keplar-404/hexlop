"use client";

import { PlusIcon } from "lucide-react";
import type { useChatModels } from "@/components/chat/chat-models";
import { SendButton, VoiceButton } from "@/components/chat/composer-buttons";
import { ModelStudio } from "@/components/chat/model-studio";
import { ModePicker } from "@/components/chat/pickers";
import type { usePromptMenu } from "@/components/chat/prompt-menu";
import type { useDictation } from "@/components/chat/voice";
import { InputGroupAddon, InputGroupButton } from "@/components/ui/input-group";
import { modelIn } from "@/lib/providers";

// Under the prompt: attach (+), the model pickers, the mode, voice and send.
export function ComposerBar({
	fileRef,
	attach,
	menu,
	uploading,
	picks: p,
	onFlagship,
	voice,
	running,
	input,
	resuming,
	pending,
	onStop,
}: {
	fileRef: React.RefObject<HTMLInputElement | null>;
	attach: (f: File) => Promise<void>;
	menu: ReturnType<typeof usePromptMenu>;
	uploading: boolean;
	picks: ReturnType<typeof useChatModels>;
	// A flagship model was picked: the prompt box shimmers once.
	onFlagship: () => void;
	voice: ReturnType<typeof useDictation>;
	running: boolean;
	input: string;
	resuming: boolean;
	pending?: string;
	onStop: () => void;
}) {
	return (
		<InputGroupAddon
			align="block-end"
			// Labels follow the bar's own width (pickers.tsx @[..rem]), not the screen's.
			className="@container w-full min-w-0 flex-nowrap px-3 pt-1 pb-3"
		>
			<input
				ref={fileRef}
				type="file"
				hidden
				onChange={(e) => {
					const f = e.target.files?.[0];
					e.target.value = "";
					if (f) void attach(f);
				}}
			/>
			<InputGroupButton
				type="button"
				size="icon-sm"
				variant={menu.plus ? "secondary" : "ghost"}
				aria-label="Add files, web search and apps"
				aria-expanded={menu.plus}
				disabled={uploading}
				className="-ml-2 rounded-lg transition-transform active:scale-95"
				onClick={menu.togglePlus}
			>
				<PlusIcon
					className={
						menu.plus
							? "rotate-45 transition-transform"
							: "transition-transform"
					}
				/>
			</InputGroupButton>
			<ModelStudio
				model={p.model}
				effort={p.effort}
				onModel={(m) => {
					if (m !== p.model && modelIn(p.own, m).flagship) onFlagship();
					p.setModel(m);
					p.setEffort(undefined);
				}}
				onEffort={p.setEffort}
				vision={p.vision}
				onVision={p.setVision}
				image={p.image}
				onImage={p.setImage}
				video={p.video}
				onVideo={p.setVideo}
				music={p.music}
				onMusic={p.setMusic}
			/>
			<ModePicker value={p.mode} onChange={p.setMode} />
			<div className="ml-auto flex shrink-0 items-center gap-1">
				{voice.supported && <VoiceButton voice={voice} />}
				<SendButton
					running={running}
					input={input}
					resuming={resuming}
					pending={pending}
					onStop={onStop}
				/>
			</div>
		</InputGroupAddon>
	);
}
