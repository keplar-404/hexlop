"use client";

import { canUse, SIZE_IDS, type Size } from "@repo/shared/computer-sizes";
import { LoaderCircleIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { openSettings } from "@/features/credits/usage";
import { api, errorOf } from "@/lib/api";
import { Cost } from "./cost";
import { COMPUTER_CHANGED, type Monitor } from "./monitor-data";
import { SizeCard } from "./size-card";

// Pick the computer's CPU and memory; the price of each is shown before saving.
export function Allocation({
	data,
	read,
}: {
	data: Monitor;
	read: () => Promise<boolean>;
}) {
	const [picked, setPicked] = useState<Size>();
	const [busy, setBusy] = useState(false);
	const target = useRef<Size>(undefined);
	const { size: now, made } = data;
	const size = picked ?? now;
	const moving = data.state === "moving";

	// The copy ended: the size says whether it worked.
	useEffect(() => {
		if (!target.current || moving || busy) return;
		if (now === target.current) {
			toast.success(
				made
					? "Your computer has its new size."
					: "Saved. Your computer will start with this size.",
			);
			window.dispatchEvent(new Event(COMPUTER_CHANGED));
		} else toast.error("Couldn't change the size. Your computer is as it was.");
		target.current = undefined;
		setPicked(undefined);
	}, [moving, busy, now, made]);

	async function save(to: Size) {
		setBusy(true);
		const r = await api.api.me.computer.size
			.$post({ json: { size: to } })
			.catch(() => undefined);
		if (r?.ok) {
			target.current = to;
			// Offline right after saving: keep asking, or the old size would look like a failure.
			let seen = await read();
			for (let i = 0; !seen && i < 30; i++) {
				await new Promise((r) => setTimeout(r, 2_000));
				seen = await read();
			}
			if (!seen) target.current = undefined;
		} else {
			toast.error(await errorOf(r, "Couldn't change the size."));
		}
		setBusy(false);
	}

	return (
		<div className="rounded-xl border bg-card p-4">
			<fieldset
				disabled={moving || busy}
				className="grid grid-cols-2 gap-3 @2xl:grid-cols-4"
			>
				<legend className="sr-only">Computer size</legend>
				{SIZE_IDS.map((id) => (
					<SizeCard
						key={id}
						id={id}
						plan={data.plan}
						picked={size === id}
						note={id === now && (made ? "In use" : "Your pick")}
						onPick={() => setPicked(id)}
					/>
				))}
			</fieldset>
			<Cost size={size} now={now} left={data.left} />
			<div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
				<p className="min-w-48 flex-1 text-xs text-muted-foreground">
					{made
						? "Pick any size your plan includes, up or down, any time. Changing takes a minute or two. Your files, logins and installed apps move over; open windows close."
						: "Your computer is made the first time it's used, at the size you pick here. You can change it any time."}
				</p>
				<div className="flex gap-2">
					{!canUse(data.plan, "8x8") && (
						<Button
							size="sm"
							variant="outline"
							onClick={() => openSettings("plan")}
						>
							Get more power
						</Button>
					)}
					<Button
						size="sm"
						disabled={size === now || moving || busy}
						onClick={() => void save(size)}
					>
						{(moving || busy) && <LoaderCircleIcon className="animate-spin" />}
						{moving ? "Changing size…" : "Save size"}
					</Button>
				</div>
			</div>
		</div>
	);
}
