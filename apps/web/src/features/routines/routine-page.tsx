"use client";

import { runPath } from "@repo/shared/paths";
import { ArrowLeftIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { openRun } from "@/lib/chat-ui";
import { cn } from "@/lib/utils";
import { refreshRoutines, useRoutine } from "./data";
import { RoutineEditPanel } from "./edit-panel";
import { RoutineCard } from "./routine-card";
import { editRoutine, useEditRoutine } from "./routine-current";
import { RoutineNeeds } from "./routine-needs";
import { RoutineRuns } from "./routine-runs";
import { RoutineStats } from "./routine-stats";
import { RunsChart } from "./runs-chart";
import { startTestRun } from "./start-run";

export function RoutinePage({
	id,
	onBack,
}: {
	id: string;
	// Set inside an agent's right panel: runs open in the Run tab, no page changes.
	onBack?: () => void;
}) {
	const router = useRouter();
	const { data, error } = useRoutine(id);
	const inPanel = !!onBack;
	useEditRoutine(id, !inPanel);
	// A run's chat: the panel's Run tab, or its own page.
	const showRun = (chatId: string) =>
		inPanel ? openRun(chatId) : router.push(runPath(id, chatId));
	const [testing, setTesting] = useState(false);
	const [editing, setEditing] = useState(false);
	// Set once Edit was opened: coming back slides the detail in from the right.
	const [edited, setEdited] = useState(false);

	if (error)
		return (
			<Empty>
				<EmptyHeader>
					<EmptyTitle>Routine not found</EmptyTitle>
				</EmptyHeader>
			</Empty>
		);
	if (!data)
		return (
			<div className="mx-auto w-full max-w-3xl space-y-4 p-6">
				<Skeleton className="h-8 w-48" />
				<Skeleton className="h-24" />
				<Skeleton className="h-48" />
			</div>
		);
	const { routine: r, stats, runs, approvals } = data;

	async function runTest() {
		setTesting(true);
		try {
			const { chatId } = await startTestRun(id);
			refreshRoutines(id);
			showRun(chatId);
		} catch (e) {
			toast.error((e as Error).message);
		} finally {
			setTesting(false);
		}
	}
	async function toggle() {
		const res = await api.api.routines[":id"].$patch({
			param: { id },
			json: { enabled: !r.enabled },
		});
		if (!res.ok) return toast.error("Could not change the routine.");
		refreshRoutines(id);
	}

	// In the panel, Edit slides in over the whole routine; Save or back slides it out.
	if (inPanel && editing)
		return (
			// Own key: a fresh element each time, so the slide replays (same `enter` animation name).
			<div
				key="edit"
				className="flex w-full min-w-0 flex-col slide-in-from-right animate-in duration-300 ease-out"
			>
				<Button
					variant="ghost"
					size="sm"
					className="mx-1 mt-3 w-fit"
					onClick={() => setEditing(false)}
				>
					<ArrowLeftIcon data-icon="inline-start" /> {r.name}
				</Button>
				<RoutineEditPanel onDone={() => setEditing(false)} />
			</div>
		);

	return (
		<div
			key="view"
			className={cn(
				inPanel
					? "flex w-full min-w-0 flex-col gap-4 p-3"
					: "mx-auto flex w-full max-w-3xl flex-col gap-6 overflow-y-auto p-4 sm:p-6",
				edited && "slide-in-from-left animate-in duration-300 ease-out",
			)}
		>
			{onBack && (
				<Button
					variant="ghost"
					size="sm"
					className="-ml-2 w-fit"
					onClick={onBack}
				>
					<ArrowLeftIcon /> Routines
				</Button>
			)}
			<RoutineCard
				r={r}
				runs={stats.runs}
				inPanel={inPanel}
				busy={testing}
				editing={editing}
				runTest={runTest}
				toggle={toggle}
				onEdit={() => {
					editRoutine(id);
					setEditing(true);
					setEdited(true);
				}}
				onBack={onBack}
			/>
			<RoutineStats stats={stats} runs={runs} />
			{runs.length > 0 && <RunsChart id={id} />}

			<RoutineNeeds
				approvals={approvals}
				showRun={(a) => showRun(a.chatId)}
				onDecided={() => refreshRoutines(id)}
			/>
			<RoutineRuns id={id} runs={runs} inPanel={inPanel} showRun={showRun} />
		</div>
	);
}
