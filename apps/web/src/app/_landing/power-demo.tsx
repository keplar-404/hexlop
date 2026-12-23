"use client";

import { SIZE_IDS, SIZES, type Size } from "@repo/shared/computer-sizes";
import { PLANS } from "@repo/shared/credits";
import { CpuIcon, MemoryStickIcon, PowerIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Cost } from "@/features/computer/cost";
import { LoadChart } from "@/features/computer/load-chart";
import { Meter } from "@/features/computer/meter";
import { SizeCard } from "@/features/computer/size-card";
import { usePretendLoad } from "./pretend-load";

// The app's own Resource monitor parts on made-up numbers: nothing here talks to a server.
export function PowerDemo() {
	const [on, setOn] = useState(true);
	const [size, setSize] = useState<Size>("4x8");
	const history = usePretendLoad(on, size);
	const now = on ? history.at(-1) : undefined;
	const { gb } = SIZES[size];
	return (
		<div className="relative rounded-2xl border bg-card p-4 text-left text-card-foreground shadow-2xl sm:p-5">
			<div className="mb-5 flex items-center justify-between gap-3">
				<span className="flex items-center gap-2 text-sm font-semibold">
					Resource monitor
					<span className="rounded-full border px-2 py-0.5 font-mono text-[10px] font-normal text-muted-foreground uppercase">
						Demo · {on ? "on" : "off"}
					</span>
				</span>
				<Button
					size="sm"
					variant={on ? "outline" : "default"}
					onClick={() => setOn(!on)}
				>
					<PowerIcon />
					{on ? "Turn off" : "Turn on"}
				</Button>
			</div>
			<div className="mb-5 grid grid-cols-2 gap-5">
				<Meter icon={CpuIcon} label="CPU" value={now?.cpu ?? 0} max={100}>
					{now?.cpu ?? 0}%
				</Meter>
				<Meter
					icon={MemoryStickIcon}
					label="Memory"
					value={now?.mem ?? 0}
					max={100}
				>
					{(((now?.mem ?? 0) / 100) * gb).toFixed(1)} / {gb} GB
				</Meter>
			</div>
			<LoadChart history={history} />
			<fieldset className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
				<legend className="sr-only">Computer size</legend>
				{SIZE_IDS.map((id) => (
					<SizeCard
						key={id}
						id={id}
						plan="premium"
						picked={size === id}
						note={size === id && "In use"}
						onPick={() => setSize(id)}
					/>
				))}
			</fieldset>
			<Cost size={size} now={size} left={PLANS.premium.credits} />
		</div>
	);
}
