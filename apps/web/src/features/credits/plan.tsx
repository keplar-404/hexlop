"use client";

import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Buy } from "@/features/payments/buy"; // test payments module
import { Blocks, Dots } from "./dots";
import { Extra } from "./extra";
import { day, KINDS } from "./glance";
import {
	spentOn,
	spentToday,
	spentTotal,
	type Usage,
	usedOf,
	useUsage,
} from "./usage";

const PERKS: Record<Usage["plan"], string> = {
	basic: "Try every feature",
	standard: "For daily work with agents and the computer",
	premium: "For heavy computer and media use",
};
const Label = ({ children, title }: { children: string; title?: string }) => (
	<div className="mb-3">
		<p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
			{children}
		</p>
		{title && <p className="mt-0.5 font-semibold">{title}</p>}
	</div>
);
// biome-ignore lint/correctness/noUnusedVariables: used again once the test payments module is deleted
const Soon = ({ quiet }: { quiet?: boolean }) => (
	<Button
		size="sm"
		variant={quiet ? "outline" : "secondary"}
		disabled
		title="Payments are coming soon"
		className="w-full disabled:pointer-events-auto disabled:cursor-not-allowed"
	>
		Coming soon
	</Button>
);
const when = (iso: string) =>
	new Date(iso).toLocaleString(undefined, {
		month: "short",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});

// Settings > Plan & usage: balance, plans and history on one page.
export function PlanSettings({
	Head,
}: {
	Head: (p: { title: string; children: string }) => React.ReactNode;
}) {
	const { usage, refresh } = useUsage();
	// biome-ignore lint/correctness/useExhaustiveDependencies: once on open
	useEffect(refresh, []);
	return (
		<>
			<Head title="Plan & usage">
				Manage your subscription, credit usage and billing history.
			</Head>
			{!usage ? (
				<p className="text-sm text-muted-foreground">Loading…</p>
			) : (
				<div className="flex flex-col gap-7">
					<section>
						<Label>Usage</Label>
						<div className="rounded-xl border bg-card p-5">
							<div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
								<p>
									<span className="text-2xl font-semibold tabular-nums">
										{Math.max(0, usage.monthly).toLocaleString()} credits left
									</span>{" "}
									<span className="text-sm text-muted-foreground">
										of {usage.grant.toLocaleString()} total
									</span>
								</p>
								<span className="flex items-center gap-2 text-xs text-muted-foreground">
									<Badge variant="outline">
										{usage.plans[usage.plan].name}
									</Badge>
									Refills {day(usage.periodEnd)}
								</span>
							</div>
							<Dots value={usedOf(usage)} max={usage.grant} count={96} />
							<div className="mt-5 grid gap-6 sm:grid-cols-3 sm:divide-x [&>*]:sm:pr-6">
								{KINDS.map((k) => (
									<div key={k.id} className="flex flex-col gap-2">
										<div className="flex items-center justify-between text-xs">
											<span className="flex items-center gap-1.5 font-mono text-muted-foreground uppercase">
												<k.icon className="size-3.5" />
												{k.label}
											</span>
											<span className="font-medium tabular-nums">
												{spentOn(usage, k.id).toLocaleString()}
											</span>
										</div>
										<Blocks
											value={spentOn(usage, k.id)}
											today={spentToday(usage, k.id)}
											max={spentTotal(usage)}
										/>
									</div>
								))}
							</div>
						</div>
						<p className="mt-2 flex gap-4 text-xs text-muted-foreground">
							<span className="flex items-center gap-1.5">
								<span className="size-2 rounded-[2px] bg-primary" /> Total usage
								this month
							</span>
							<span className="flex items-center gap-1.5">
								<span className="size-2 rounded-[2px] bg-foreground/85" /> Last
								24 hours
							</span>
						</p>
						<Extra usage={usage} />
						{usage.left <= 0 && (
							<p className="mt-2 text-sm text-destructive">
								You're out of credits. Chat and the computer are paused until
								the refill or an upgrade.
							</p>
						)}
					</section>

					<section>
						<Label title="Current plans & upgrades">Plan</Label>
						<div className="grid gap-3 sm:grid-cols-3">
							{(Object.keys(usage.plans) as Usage["plan"][]).map((id) => {
								const p = usage.plans[id];
								const current = id === usage.plan;
								return (
									<div
										key={id}
										className={cn(
											"flex flex-col gap-1 rounded-xl border bg-card p-4",
											id === "premium" &&
												"orbit-border border-primary/30 shadow-[0_0_24px_-8px] shadow-primary/40",
										)}
									>
										<p className="text-sm font-medium">{p.name}</p>
										<p className="text-2xl font-semibold">
											{p.price ? `$${p.price}` : "Free"}
											{p.price > 0 && (
												<span className="text-sm font-normal text-muted-foreground">
													{" "}
													/ mo
												</span>
											)}
										</p>
										<p className="text-xs text-muted-foreground">
											{p.credits.toLocaleString()} credits / mo
										</p>
										<p className="mb-3 text-xs text-muted-foreground">
											{PERKS[id]}
										</p>
										<div className="mt-auto">
											{current ? (
												<Button
													size="sm"
													variant="outline"
													className="w-full cursor-pointer"
												>
													<CheckIcon /> Current plan
												</Button>
											) : (
												// test payments module: was <Soon />
												<Buy
													item={id}
													label={
														p.price > usage.plans[usage.plan].price
															? "Upgrade"
															: "Switch"
													}
												/>
											)}
										</div>
									</div>
								);
							})}
						</div>
						<div className="mt-3 flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
							<div>
								<p className="text-sm font-medium">
									Credit pack: {usage.pack.credits.toLocaleString()} credits for
									${usage.pack.price}
								</p>
								<p className="text-xs text-muted-foreground">
									Bought credits never expire and are used after your plan's.
								</p>
							</div>
							<div className="w-32 shrink-0">
								{/* test payments module: was <Soon quiet /> */}
								<Buy item="pack" label="Buy" quiet />
							</div>
						</div>
					</section>

					<section>
						<Label title="Purchase history">Billing</Label>
						{usage.purchases.length === 0 ? (
							<p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
								No purchases yet. Plan upgrades and credit packs will show here.
							</p>
						) : (
							<div className="max-h-72 overflow-y-auto rounded-xl border bg-card">
								<table className="w-full text-sm">
									<thead className="sticky top-0 bg-card text-xs text-muted-foreground">
										<tr>
											<th className="px-4 py-2 text-left font-medium">Date</th>
											<th className="px-4 py-2 text-left font-medium">Item</th>
											<th className="px-4 py-2 text-right font-medium">
												Credits
											</th>
										</tr>
									</thead>
									<tbody className="divide-y">
										{usage.purchases.map((r, i) => (
											// biome-ignore lint/suspicious/noArrayIndexKey: read-only list
											<tr key={i}>
												<td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">
													{when(r.at)}
												</td>
												<td className="px-4 py-2.5">{r.note ?? "Credits"}</td>
												<td className="px-4 py-2.5 text-right tabular-nums">
													+{r.delta.toLocaleString()}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						)}
					</section>
				</div>
			)}
		</>
	);
}
