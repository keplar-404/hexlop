"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { Allocation } from "./allocation";
import { Label, Live } from "./live";
import { useMonitor } from "./monitor-data";
import { PowerButton } from "./power-button";

const STATE = { on: "Live", off: "Off", moving: "Changing size" } as const;

// Settings > Resource monitor: what the cloud computer uses now, per agent, and its size.
export function ResourceMonitor({
	Head,
}: {
	Head: (p: {
		title: React.ReactNode;
		children: React.ReactNode;
		action?: React.ReactNode;
	}) => React.ReactNode;
}) {
	const { data, failed, read } = useMonitor();
	const on = data?.state === "on" && !failed;
	return (
		<>
			<Head
				action={data && <PowerButton data={data} read={read} />}
				title={
					<>
						Resource monitor
						{data && (
							<span className="flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] font-normal text-muted-foreground uppercase">
								<span
									className={
										on
											? "size-1.5 animate-pulse rounded-full bg-primary shadow-[0_0_6px] shadow-primary motion-reduce:animate-none"
											: "size-1.5 rounded-full bg-muted-foreground/50"
									}
								/>
								{failed ? "Reconnecting" : STATE[data.state]}
							</span>
						)}
					</>
				}
			>
				What your cloud computer and the agents on it use, and how powerful it
				is.
			</Head>
			{!data ? (
				failed ? (
					<p className="text-sm text-destructive">
						Couldn't read the computer. Trying again…
					</p>
				) : (
					<div className="flex flex-col gap-7" aria-busy>
						<Skeleton className="h-64 rounded-xl" />
						<Skeleton className="h-40 rounded-xl" />
					</div>
				)
			) : (
				<div className="flex flex-col gap-7">
					{data.use ? (
						<Live use={data.use} />
					) : (
						<p className="rounded-xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
							{data.state === "moving"
								? "Copying your files to the new computer. Agents wait until it's done."
								: "The computer is off and costs nothing. Turn it on here; it also starts by itself when an agent needs it."}
						</p>
					)}
					<section>
						<Label>Allocation</Label>
						<Allocation data={data} read={read} />
					</section>
				</div>
			)}
		</>
	);
}
