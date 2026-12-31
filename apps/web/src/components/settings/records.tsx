"use client";

import { useDeferredValue, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import {
	Empty,
	Loading,
	LoadMore,
	Rows,
	SearchBox,
	SectionHead,
} from "./layout";
import { type Rec, RecordRow } from "./record-row";

type Page = {
	records: Rec[];
	total: number;
	kinds: { kind: string; count: number }[];
};

export function RecordsSettings() {
	const [kind, setKind] = useState<string>();
	const [text, setText] = useState("");
	const query = useDeferredValue(text.trim());
	const [page, setPage] = useState<Page>();

	const read = (from = 0) =>
		api.api.records
			.$get({
				query: {
					...(kind && { kind }),
					...(query && { query }),
					from: String(from),
				},
			})
			.then((res) => (res.ok ? res.json() : undefined))
			.catch(() => undefined);

	// biome-ignore lint/correctness/useExhaustiveDependencies: read again only when what is looked for changes
	useEffect(() => {
		let old = false;
		// Waits for a pause in the typing: one read, not one per letter.
		const wait = setTimeout(
			async () => {
				const found = await read();
				if (old) return;
				if (found) setPage(found);
				else toast.error("Could not load your records.");
			},
			query ? 250 : 0,
		);
		return () => {
			old = true;
			clearTimeout(wait);
		};
	}, [kind, query]);

	async function more(shown: Rec[]) {
		const next = await read(shown.length);
		if (!next) return toast.error("Could not load more records.");
		// Only if the list is still the one that was scrolled.
		setPage((p) =>
			p?.records === shown
				? { ...next, records: [...shown, ...next.records] }
				: p,
		);
	}

	async function remove({ id, kind: of }: Rec) {
		const res = await api.api.records[":id"]
			.$delete({ param: { id } })
			.catch(() => undefined);
		if (!res?.ok) return toast.error("Could not delete the record.");
		setPage(
			(p) =>
				p && {
					...p,
					total: p.total - 1,
					kinds: p.kinds
						.map((k) => (k.kind === of ? { ...k, count: k.count - 1 } : k))
						.filter((k) => k.count > 0),
					records: p.records.filter((r) => r.id !== id),
				},
		);
	}

	const searching = !!query || !!kind;
	return (
		<>
			<SectionHead title="Records">
				What your agents keep track of for your business, such as customers,
				leads, jobs and posts. All your agents and routines use the same list.
			</SectionHead>
			<SearchBox
				value={text}
				onChange={setText}
				placeholder="Search records"
				label="Search records"
			/>
			{!!page?.kinds.length && (
				<div className="mb-3 flex flex-wrap gap-2">
					{[undefined, ...page.kinds].map((k) => (
						<Button
							key={k?.kind ?? ""}
							size="sm"
							variant={kind === k?.kind ? "secondary" : "outline"}
							aria-pressed={kind === k?.kind}
							onClick={() => setKind(k?.kind)}
							className="capitalize"
						>
							{k ? `${k.kind} ${k.count}` : "All"}
						</Button>
					))}
				</div>
			)}
			<Rows>
				{!page && <Loading>Loading records…</Loading>}
				{page?.records.length === 0 && (
					<Empty>
						{searching
							? "Nothing found."
							: "No records yet. Tell an agent: “Keep a list of my customers.”"}
					</Empty>
				)}
				{page?.records.map((r) => (
					<RecordRow key={r.id} r={r} onDelete={() => remove(r)} />
				))}
			</Rows>
			{page && page.records.length < page.total && (
				<LoadMore
					key={page.records.length}
					onLoad={() => void more(page.records)}
				/>
			)}
		</>
	);
}
