"use client";
import { useRef } from "react";
import { usePromptMenu } from "@/components/chat/prompt-menu";
import { useKept } from "@/components/chat/use-kept";
import { withCommands } from "@/components/chat/user-message";
import { useDictation } from "@/components/chat/voice";
import { InputGroupTextarea } from "@/components/ui/input-group";

// The prompt textarea. A transparent copy under it boxes each /command the user typed.
export function PromptBox({
	input,
	setInput,
	inputRef,
	menu,
	placeholder,
	disabled,
	onEnter,
}: {
	input: string;
	setInput: (v: string) => void;
	inputRef: React.RefObject<HTMLTextAreaElement | null>;
	menu: ReturnType<typeof usePromptMenu>;
	placeholder: string;
	disabled: boolean;
	onEnter: () => void;
}) {
	const marksRef = useRef<HTMLDivElement>(null);
	return (
		<div className="relative w-full">
			<div
				ref={marksRef}
				aria-hidden
				className="pointer-events-none absolute inset-0 overflow-hidden px-3 pt-3 pb-2 text-base break-words whitespace-pre-wrap text-transparent md:text-sm"
			>
				{withCommands(
					`${input}
`,
					// -mx cancels px so the box widens without moving the text under it.
					"-mx-1 rounded-md bg-primary/20 px-1 py-0.5 text-transparent ring-1 ring-primary/50",
				)}
			</div>
			<InputGroupTextarea
				ref={inputRef}
				value={input}
				onChange={(e) => {
					setInput(e.target.value);
					menu.onType();
				}}
				placeholder={placeholder}
				aria-label="Message"
				aria-expanded={menu.open}
				disabled={disabled}
				className="relative max-h-40 min-h-14 px-3 pt-3 placeholder:overflow-hidden placeholder:text-ellipsis placeholder:whitespace-nowrap text-base md:text-sm"
				onScroll={(e) => {
					if (marksRef.current)
						marksRef.current.scrollTop = e.currentTarget.scrollTop;
				}}
				onKeyDown={(e) => {
					if (menu.onKeyDown(e)) return e.preventDefault();
					if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
						e.preventDefault();
						onEnter();
					}
				}}
			/>
		</div>
	);
}

// The prompt's state: its text, voice typing into it, and the @ and / menu over it.
export function usePrompt(
	chatId: string | undefined,
	setMode: (m: string) => void,
) {
	const [input, setInput] = useKept(`draft:${chatId}`, "");
	const inputRef = useRef<HTMLTextAreaElement>(null);
	const fileRef = useRef<HTMLInputElement>(null);
	const voice = useDictation((text) =>
		setInput((v) => (v.trim() ? `${v.trimEnd()} ${text}` : text)),
	);
	const menu = usePromptMenu({
		draft: input,
		setDraft: setInput,
		focus: () => inputRef.current?.focus(),
		attach: chatId ? () => fileRef.current?.click() : undefined,
		setMode,
	});
	return { input, setInput, inputRef, fileRef, voice, menu };
}
