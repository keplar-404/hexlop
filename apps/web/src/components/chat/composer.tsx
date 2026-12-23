"use client";

import type { useEveAgent } from "eve/react";
import { useRef, useState } from "react";
import type { useChatModels } from "@/components/chat/chat-models";
import { ChatStats } from "@/components/chat/chat-stats";
import { UploadChip, type useUpload } from "@/components/chat/chat-upload";
import { ComposerBar } from "@/components/chat/composer-bar";
import type { usePrompt } from "@/components/chat/prompt-box";
import { PromptBox } from "@/components/chat/prompt-box";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";
import { useMessageScroller } from "@/components/ui/message-scroller";

// The prompt form: the @ and / menu, chips and the file, the prompt, and the bar under it.
export function Composer({
	hidden,
	onSend,
	onStop,
	prompt,
	files,
	picks,
	running,
	resuming,
	pending,
	view,
}: {
	hidden?: boolean;
	onSend: () => void;
	onStop: () => void;
	prompt: ReturnType<typeof usePrompt>;
	files: ReturnType<typeof useUpload>;
	picks: ReturnType<typeof useChatModels>;
	running: boolean;
	resuming: boolean;
	pending?: string;
	view: ReturnType<typeof useEveAgent>["view"];
}) {
	const { input, setInput, inputRef, fileRef, menu, voice } = prompt;
	const { scrollToEnd } = useMessageScroller();
	const formRef = useRef<HTMLFormElement>(null);
	// Picking a flagship model shimmers the box once.
	const [sweep, setSweep] = useState(0);
	return (
		<>
			<form
				ref={formRef}
				className={hidden ? "hidden" : "relative"}
				onSubmit={(e) => {
					e.preventDefault();
					onSend();
					scrollToEnd();
				}}
			>
				{menu.menu}
				<InputGroup className="isolate overflow-hidden rounded-xl bg-card shadow-md transition-[border-color,box-shadow] has-[[data-slot=input-group-control]:focus-visible]:ring-2 dark:bg-card">
					{sweep > 0 && (
						<span
							key={sweep}
							data-sweep
							aria-hidden
							className="pointer-events-none absolute inset-0 -z-10 animate-[sweep_1500ms_cubic-bezier(0.16,1,0.3,1)_both] bg-[linear-gradient(90deg,transparent,var(--primary),var(--chart-2),var(--chart-3),var(--chart-2),var(--primary),transparent)]"
						/>
					)}
					{(files.upload || menu.chipList) && (
						<InputGroupAddon align="block-start" className="flex-wrap gap-1.5">
							{menu.chipList}
							{files.upload && (
								<UploadChip
									upload={files.upload}
									onRemove={() => files.setUpload(undefined)}
								/>
							)}
						</InputGroupAddon>
					)}
					<PromptBox
						input={input}
						setInput={setInput}
						inputRef={inputRef}
						menu={menu}
						disabled={resuming}
						placeholder={
							voice.state === "recording"
								? "Listening…"
								: running
									? "Steer the assistant…"
									: "Ask anything. @ for files and apps, / for commands"
						}
						onEnter={() => formRef.current?.requestSubmit()}
					/>
					<ComposerBar
						fileRef={fileRef}
						attach={files.attach}
						menu={menu}
						uploading={files.upload?.state === "uploading"}
						picks={picks}
						onFlagship={() => setSweep((n) => n + 1)}
						voice={voice}
						running={running}
						input={input}
						resuming={resuming}
						pending={pending}
						onStop={onStop}
					/>
				</InputGroup>
			</form>
			{/* A run in the right panel has no stats line. */}
			{!hidden && (
				<div
					aria-live="polite"
					className="flex min-h-5 shrink-0 items-center justify-center"
				>
					{/* Always shown; only the numbers change. The send button shows sending. */}
					<ChatStats view={view} contextWindow={picks.current.contextWindow} />
				</div>
			)}
		</>
	);
}
