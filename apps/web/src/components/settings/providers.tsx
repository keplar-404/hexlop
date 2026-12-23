"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { changeProviders, getProviders, type Provider } from "@/lib/providers";

import { keyOwner } from "./key-owner";
import { Empty, Loading, Rows, SearchBox, SectionHead } from "./layout";
import { ProviderRow } from "./provider-row";

// AI providers section: secrets are never sent back.
export function ProvidersSettings() {
	const [list, setList] = useState<Provider[]>();
	const [q, setQ] = useState("");
	const [open, setOpen] = useState<string>();
	// A key pasted into the wrong provider's form, on its way to its own.
	const [moved, setMoved] = useState<{ id: string; key: string }>();
	const [busy, setBusy] = useState<string>();

	const load = () => void getProviders().then((s) => setList(s.providers));
	useEffect(load, []);

	async function remove(p: Provider) {
		setBusy(p.id);
		const res = await api.api.me.providers[":id"]
			.$delete({ param: { id: p.id } })
			.catch(() => undefined);
		setBusy(undefined);
		if (!res?.ok) return toast.error("Could not remove it.");
		changeProviders();
		load();
	}

	const term = q.trim().toLowerCase();
	const shown = list
		?.filter((p) => p.name.toLowerCase().includes(term))
		.sort(
			(a, b) =>
				Number(!!b.saved) - Number(!!a.saved) ||
				Number(a.id === "custom") - Number(b.id === "custom"),
		);
	return (
		<>
			<SectionHead title="Model providers">
				Use models from your own AI provider accounts, billed to you. Add a key
				and that provider's models appear in the chat's model picker. Keys are
				stored encrypted and never shown again.
			</SectionHead>
			<SearchBox
				value={q}
				onChange={setQ}
				placeholder={`Search ${list?.length ?? ""} providers`}
				label="Search providers"
			/>
			<Rows>
				{shown === undefined && <Loading>Loading providers…</Loading>}
				{shown?.length === 0 && <Empty>No providers match “{q}”.</Empty>}
				{shown?.map((p) => (
					<ProviderRow
						key={p.id}
						p={p}
						open={open === p.id}
						busy={busy === p.id}
						onOpen={() => {
							setMoved(undefined);
							setOpen(p.id);
						}}
						moved={moved?.id === p.id ? moved.key : undefined}
						onKey={(key) => {
							const to = list?.find((x) => x.id === keyOwner(key));
							// Azure and the like take other makers' keys: only a plain key form is checked.
							if (!to || to.id === p.id || p.kind !== "key") return false;
							setQ("");
							setMoved({ id: to.id, key });
							setOpen(to.id);
							return true;
						}}
						onRemove={() => void remove(p)}
						onClose={() => setOpen(undefined)}
						onSaved={() => {
							setOpen(undefined);
							changeProviders();
							load();
						}}
					/>
				))}
			</Rows>
		</>
	);
}
