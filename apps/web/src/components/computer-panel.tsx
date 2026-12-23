"use client";

import { chatIdOf } from "@repo/shared/paths";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useMemberScreens } from "@/components/chat/subagent-store";
import { useGroups } from "@/features/groups/data";
import { useChatAvatarRef } from "@/lib/avatar";
import {
	useComputerBusy,
	useComputerSession,
	useComputerSteps,
} from "@/lib/chat-ui";
import { ComputerFace } from "./computer-face";
import { ComputerHeader } from "./computer-header";
import { ScreenNote } from "./computer-screen-note";
import { ScreenPicker } from "./computer-screens";
import { ComputerSteps } from "./computer-steps";
import { useComputer } from "./use-computer";
import { useExpanded } from "./use-expanded";

export function ComputerPanel() {
	const chatId = chatIdOf(usePathname());
	// Group chat: every member gets a tab, and the face is the picked agent's own.
	const group = useGroups()?.find((g) => g.id === chatId);
	const screens = useMemberScreens();
	const [pick, setPick] = useState<string>();
	const faceId = group
		? ((pick && group.members[group.names.indexOf(pick)]) ??
			group.admin ??
			chatId)
		: chatId;
	const avatarRef = useChatAvatarRef(faceId);
	const own = useComputerSession();
	// ponytail: no auto-follow; add when users miss a member starting work.
	const session = (pick && screens.get(pick)) || own;
	// A member picked before it has used the computer here: say so instead of showing the Admin's screen.
	const noScreen = !!pick && !screens.has(pick);
	const busy = useComputerBusy();
	const steps = useComputerSteps();
	const {
		views,
		key,
		view,
		error,
		control,
		setControl,
		paused,
		turnOn,
		pause,
	} = useComputer({ session, busy, steps });
	const [expanded, setExpanded] = useExpanded();
	const url = view?.url;
	const srcOf = (k: string, u: string) =>
		control && k === key ? u : `${u}&view_only=true`;
	return (
		<div className="flex h-full min-h-0 min-w-0 flex-col gap-3 scrollbar-thin scrollbar-gutter-stable overflow-y-auto overscroll-contain p-3 [scrollbar-width:auto]! *:shrink-0">
			{(group || screens.size > 0) && (
				<ScreenPicker
					names={[...new Set([...(group?.names ?? []), ...screens.keys()])]}
					pick={pick}
					setPick={setPick}
				/>
			)}
			{/* Restyled, not moved: moving remounts the iframe and its stream. */}
			<div
				aria-hidden
				onClick={() => setExpanded(false)}
				className={expanded ? "fixed inset-0 z-40 bg-black/60" : "hidden"}
			/>
			{!expanded && chatId && (
				<ComputerFace
					chatId={chatId}
					faceId={faceId}
					avatarRef={avatarRef}
					paused={paused}
					url={url}
					busy={busy}
					error={error}
					steps={steps}
				/>
			)}
			<section
				aria-label="Your computer"
				className={`flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm ${expanded ? "fixed inset-4 z-50 shadow-2xl" : "relative z-1 shrink-0"}`}
			>
				<ComputerHeader
					url={url}
					desktop={view?.desktop}
					startedAt={view?.startedAt}
					paused={paused}
					error={error}
					control={control}
					setControl={setControl}
					turnOn={turnOn}
					pause={pause}
					expanded={expanded}
					setExpanded={setExpanded}
				/>
				<div
					className={`relative overflow-hidden bg-muted/40 ${expanded ? "min-h-0 flex-1" : "mx-3 mb-3 aspect-[16/10] rounded-xl"}`}
				>
					{!paused &&
						Object.entries(views).map(([k, v]) => (
							<iframe
								key={srcOf(k, v.url)}
								src={srcOf(k, v.url)}
								title="Your computer, live"
								className={`absolute inset-0 size-full border-0 ${k === key && !noScreen ? "" : "invisible"}`}
								allow="clipboard-read; clipboard-write"
							/>
						))}
					<ScreenNote
						noScreen={noScreen}
						pick={pick}
						paused={paused}
						url={url}
						error={error}
						turnOn={turnOn}
					/>
				</div>
			</section>
			<ComputerSteps steps={steps} />
		</div>
	);
}
