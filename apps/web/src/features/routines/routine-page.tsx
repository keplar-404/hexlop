"use client";

import {
	ArrowLeftIcon,
	CheckIcon,
	CopyIcon,
	PauseIcon,
	PencilIcon,
	PlayIcon,
	Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Glide } from "@/components/ui/glide";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemMedia,
	ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { dropCachedChat, forgetChatCheck } from "@/lib/chat-cache";
import { openRun } from "@/lib/chat-ui";
import { cn } from "@/lib/utils";
import {
	forgetRoutine,
	type RoutinePage as Page,
	refreshRoutines,
	useRoutine,
} from "./data";
import { RoutineEditPanel } from "./edit-panel";
import { editRoutine, useEditRoutine } from "./routine-current";
import { RoutineTile } from "./routine-tile";
import { RunsChart } from "./runs-chart";
import { startTestRun } from "./start-run";
import { describeTiming, type Repeat } from "./timing";

type Approval = Page["approvals"][number];
const STATUS: Record<
	string,
	{
		label: string;
		variant: "default" | "secondary" | "destructive" | "outline";
	}
> = {
	running: { label: "Running", variant: "secondary" },
	ok: { label: "Done", variant: "outline" },
	failed: { label: "Failed", variant: "destructive" },
	needs_you: { label: "Needs you", variant: "default" },
};
const day = (d: string | Date) => {
	const t = new Date(d);
	const diff = Math.round(
		(new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) /
			864e5,
	);
	return diff === 0
		? "Today"
		: diff === 1
			? "Yesterday"
			: t.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};
const time = (d: string | Date) =>
	new Date(d).toLocaleTimeString(undefined, { timeStyle: "short" });
const when = (d: string | Date) =>
	new Date(d).toLocaleString(undefined, {
		dateStyle: "medium",
		timeStyle: "short",
	});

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
		inPanel
			? openRun(chatId)
			: router.push(`/dashboard/routines/${id}/runs/${chatId}`);
	const [review, setReview] = useState<Approval>();
	const [busy, setBusy] = useState<string>();
	const [confirmDelete, setConfirmDelete] = useState(false);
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
		setBusy("test");
		try {
			const { chatId } = await startTestRun(id);
			refreshRoutines(id);
			showRun(chatId);
		} catch (e) {
			toast.error((e as Error).message);
		} finally {
			setBusy(undefined);
		}
	}
	async function decide(a: Approval, decision: "approve" | "cancel") {
		setBusy(a.id);
		const res = await api.api.routines.approvals[":id"]
			.$post({ param: { id: a.id }, json: { decision } })
			.catch(() => undefined);
		setBusy(undefined);
		setReview(undefined);
		const body = (await res?.json().catch(() => ({}))) as
			| { error?: string; result?: string }
			| undefined;
		refreshRoutines(id);
		if (!res?.ok)
			return toast.error(body?.error ?? body?.result ?? "That didn't work.");
		if (decision === "cancel") return toast("Draft cancelled");
		if (a.kind === "chat") return showRun(a.chatId);
		toast.success("Approved and done");
	}
	async function remove() {
		setBusy("delete");
		const res = await api.api.routines[":id"]
			.$delete({ param: { id } })
			.catch(() => undefined);
		setBusy(undefined);
		if (!res?.ok) return toast.error("Could not delete the routine.");
		const { chatIds } = (await res.json()) as { chatIds: string[] };
		for (const c of chatIds) {
			void dropCachedChat(c);
			forgetChatCheck(c);
		}
		setConfirmDelete(false);
		if (onBack) onBack();
		else router.push("/dashboard/chat");
		forgetRoutine(id);
		toast("Routine deleted");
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
			<Card size="sm">
				<CardHeader className="flex items-start gap-3">
					<RoutineTile r={r} />
					<div className="flex min-w-0 flex-1 flex-col gap-0.5">
						<div className="flex items-center gap-2">
							<h1 className="truncate text-base font-semibold">{r.name}</h1>
							<Badge variant="outline" className="ml-auto shrink-0 gap-1.5">
								<span
									className={cn(
										"size-1.5 rounded-full",
										r.enabled ? "bg-emerald-500" : "bg-amber-500",
									)}
								/>
								{r.enabled ? "Active" : "Paused"}
							</Badge>
						</div>
						<CardDescription className="truncate">
							{describeTiming({
								startAt: r.startAt,
								repeat: r.repeat as Repeat,
								app: r.app,
							})}{" "}
							· {r.timezone}
							{r.enabled && r.nextRunAt ? ` · next ${when(r.nextRunAt)}` : ""}
						</CardDescription>
						<button
							type="button"
							className={cn(
								"w-fit items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground",
								inPanel ? "hidden" : "inline-flex",
							)}
							onClick={() =>
								navigator.clipboard
									.writeText(r.id)
									.then(() => toast("Routine ID copied"))
							}
						>
							{r.id} <CopyIcon aria-label="Copy routine ID" />
						</button>
					</div>
				</CardHeader>
				<CardFooter className="flex flex-wrap gap-2">
					<Button size="sm" onClick={runTest} disabled={busy === "test"}>
						<PlayIcon data-icon="inline-start" />
						{busy === "test" ? "Starting…" : "Run test"}
					</Button>
					<Button variant="outline" size="sm" onClick={toggle}>
						{r.enabled ? (
							<PauseIcon data-icon="inline-start" />
						) : (
							<PlayIcon data-icon="inline-start" />
						)}
						{r.enabled ? "Pause" : "Resume"}
					</Button>
					{inPanel && (
						<Button
							variant="outline"
							size="sm"
							aria-pressed={editing}
							onClick={() => {
								editRoutine(id);
								setEditing(true);
								setEdited(true);
							}}
						>
							<PencilIcon data-icon="inline-start" /> Edit
						</Button>
					)}
					<Button
						variant="outline"
						size="icon-sm"
						aria-label="Delete routine"
						title="Delete routine"
						className="hover:text-destructive"
						onClick={() => setConfirmDelete(true)}
					>
						<Trash2Icon />
					</Button>
				</CardFooter>
			</Card>

			<div className="grid grid-cols-3 gap-2">
				{(
					[
						["Runs", stats.runs, "Total runs"],
						[
							"Success",
							stats.ok + stats.failed
								? `${Math.round((100 * stats.ok) / (stats.ok + stats.failed))}%`
								: "–",
							`${stats.failed} failure${stats.failed === 1 ? "" : "s"}`,
						],
						[
							"Last run",
							runs[0] ? day(runs[0].startedAt) : "–",
							runs[0]
								? `${time(runs[0].startedAt)} · ${STATUS[runs[0].status]?.label ?? runs[0].status}`
								: "No runs yet",
						],
					] as const
				).map(([label, value, note]) => (
					<Card key={label} size="sm" className="min-w-0">
						<CardHeader className="gap-1">
							<CardDescription className="font-mono text-[11px] uppercase">
								{label}
							</CardDescription>
							<CardTitle className="truncate text-lg tabular-nums">
								{value}
							</CardTitle>
							<CardDescription className="truncate text-xs">
								{note}
							</CardDescription>
						</CardHeader>
					</Card>
				))}
			</div>

			{runs.length > 0 && <RunsChart id={id} />}

			<section className="flex flex-col gap-2">
				{approvals.length === 0 ? (
					<Item variant="outline" size="sm">
						<ItemMedia>
							<CheckIcon />
						</ItemMedia>
						<ItemContent>
							<ItemTitle className="font-normal text-muted-foreground">
								<span className="font-medium text-foreground">Needs you:</span>
								Nothing waiting on you
							</ItemTitle>
						</ItemContent>
					</Item>
				) : (
					<h2 className="flex items-center gap-2 text-sm font-medium">
						Needs you <Badge>{approvals.length}</Badge>
					</h2>
				)}
				<ItemGroup className="gap-2">
					<Glide items="[data-glide-item]" />
					{approvals.map((a) => (
						<Item
							key={a.id}
							variant="outline"
							size="sm"
							data-glide-item
							className="flex-wrap"
						>
							<ItemContent className="min-w-48">
								<ItemTitle className="w-full">
									<span className="truncate">{a.title}</span>
								</ItemTitle>
								<ItemDescription className="truncate">
									{a.summary} · from{" "}
									<button
										type="button"
										className="underline-offset-2 hover:underline"
										onClick={() => showRun(a.chatId)}
									>
										run of {when(a.createdAt)}
									</button>
								</ItemDescription>
							</ItemContent>
							<ItemActions>
								<Button
									size="sm"
									variant="outline"
									onClick={() => setReview(a)}
								>
									Review
								</Button>
								<Button
									size="sm"
									variant="ghost"
									disabled={busy === a.id}
									onClick={() => decide(a, "cancel")}
								>
									Cancel
								</Button>
								<Button
									size="sm"
									disabled={busy === a.id}
									onClick={() => decide(a, "approve")}
								>
									Approve
								</Button>
							</ItemActions>
						</Item>
					))}
				</ItemGroup>
			</section>

			<section className="flex flex-col gap-2">
				<h2 className="font-mono text-[11px] text-muted-foreground uppercase">
					Runs
				</h2>
				{runs.length === 0 && (
					<p className="text-sm text-muted-foreground">
						No runs yet. Press Run test to try it now.
					</p>
				)}
				<ol className="flex flex-col">
					<Glide items="[data-glide-item]" />
					{runs.map((run, i) => {
						const row = (
							<>
								<span className="flex flex-col items-center self-stretch pt-1.5">
									<span
										className={cn(
											"size-2 shrink-0 rounded-full",
											run.status === "failed"
												? "bg-destructive"
												: run.status === "ok"
													? "bg-muted-foreground"
													: "bg-primary",
										)}
									/>
									{i < runs.length - 1 && (
										<span className="w-px flex-1 bg-border" />
									)}
								</span>
								<span className="flex min-w-0 flex-1 flex-col gap-1">
									<span className="flex flex-wrap items-center gap-2">
										<span className="text-sm font-medium">
											{when(run.startedAt)}
										</span>
										<Badge variant={STATUS[run.status]?.variant ?? "outline"}>
											{STATUS[run.status]?.label ?? run.status}
										</Badge>
										{run.trigger !== "schedule" && (
											<Badge variant="secondary">
												{run.trigger === "event" ? "event" : "test"}
											</Badge>
										)}
									</span>
									{(run.error || run.summary) && (
										<span className="line-clamp-2 text-xs text-muted-foreground">
											{run.error || run.summary}
										</span>
									)}
								</span>
							</>
						);
						const cls = "flex w-full gap-3 rounded-md p-2 text-left";
						return (
							<li key={run.id}>
								{inPanel ? (
									<button
										type="button"
										data-glide-item
										className={cls}
										onClick={() => showRun(run.chatId)}
									>
										{row}
									</button>
								) : (
									<Link
										data-glide-item
										className={cls}
										href={`/dashboard/routines/${id}/runs/${run.chatId}`}
									>
										{row}
									</Link>
								)}
							</li>
						);
					})}
				</ol>
			</section>

			<Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>Delete “{r.name}”?</DialogTitle>
						<DialogDescription>
							This deletes the routine, all {stats.runs} of its run chats and
							their files, and any drafts waiting on you. It can't be undone.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button variant="outline" onClick={() => setConfirmDelete(false)}>
							Cancel
						</Button>
						<Button
							variant="destructive"
							disabled={busy === "delete"}
							onClick={remove}
						>
							{busy === "delete" ? "Deleting…" : "Delete routine"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<Dialog open={!!review} onOpenChange={(o) => !o && setReview(undefined)}>
				<DialogContent className="sm:max-w-xl">
					<DialogHeader>
						<DialogTitle>{review?.title}</DialogTitle>
						<DialogDescription>{review?.summary}</DialogDescription>
					</DialogHeader>
					<pre className="max-h-[50vh] overflow-auto rounded-md bg-muted p-3 text-sm whitespace-pre-wrap">
						{review?.preview}
					</pre>
					<DialogFooter>
						<Button
							variant="outline"
							disabled={!!busy}
							onClick={() => review && decide(review, "cancel")}
						>
							Cancel draft
						</Button>
						<Button
							disabled={!!busy}
							onClick={() => review && decide(review, "approve")}
						>
							Approve
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
