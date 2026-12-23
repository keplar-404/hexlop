"use client";

import { CpuIcon, HardDriveIcon, MemoryStickIcon } from "lucide-react";
import { AgentUse } from "./agent-use";
import { LoadChart } from "./load-chart";
import { Meter } from "./meter";
import { gb, type Use } from "./monitor-data";

export const Label = ({ children }: { children: string }) => (
	<p className="mb-3 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
		{children}
	</p>
);

// The computer right now: three meters, the last 10 minutes, and who uses it.
export function Live({ use }: { use: Use }) {
	const n = use.now;
	return (
		<>
			<section>
				<Label>Usage</Label>
				<div className="rounded-xl border bg-card p-5">
					{n ? (
						<div className="mb-5 grid gap-6 @lg:grid-cols-3">
							<Meter icon={CpuIcon} label="CPU" value={n.cpu} max={100}>
								{n.cpu}%
							</Meter>
							<Meter
								icon={MemoryStickIcon}
								label="Memory"
								value={n.memUsed}
								max={n.memTotal}
							>
								{gb(n.memUsed)} / {gb(n.memTotal)} GB
							</Meter>
							<Meter
								icon={HardDriveIcon}
								label="Disk"
								value={n.diskUsed}
								max={n.diskTotal}
							>
								{gb(n.diskUsed)} / {gb(n.diskTotal)} GB
							</Meter>
						</div>
					) : (
						<p className="mb-5 text-sm text-muted-foreground shimmer">
							Waiting for the first numbers…
						</p>
					)}
					<LoadChart history={use.history} />
				</div>
			</section>
			<section>
				<Label>Agents on it</Label>
				<AgentUse use={use} />
			</section>
		</>
	);
}
