"use client";

import { useRef, useState } from "react";
import { useMenuData } from "./app-search";
import { MenuList } from "./menu-list";
import { AppSearch } from "./menu-parts";
import { type Chip, ChipList, useChips } from "./prompt-chips";
import { slashRows, tokenOf } from "./prompt-commands";
import { atRows } from "./prompt-rows";
import type { Row } from "./prompt-sources";

export function usePromptMenu({
	draft,
	setDraft,
	focus,
	attach,
	setMode,
}: {
	draft: string;
	setDraft: (v: string) => void;
	focus: () => void;
	attach?: () => void;
	setMode: (m: string) => void;
}) {
	const [plus, setPlus] = useState(false);
	const [dismissed, setDismissed] = useState(false);
	const nav = useRef<(e: React.KeyboardEvent) => boolean>(() => false);
	const [search, setSearch] = useState("");
	const c = useChips(focus);
	const token = dismissed ? null : tokenOf(draft);
	const kind = plus ? "at" : token?.kind;
	const query = (plus ? search : (token?.query ?? "")).trim().toLowerCase();

	const data = useMenuData(kind, query);

	// The pick is made: the typed @ or / token goes (or becomes `next`), the menu closes.
	const finish = (next: string) => {
		setDraft(next);
		setPlus(false);
		setSearch("");
		focus();
	};
	const before = draft.slice(0, token?.start ?? draft.length);
	const done = () => finish(before);
	const write = (name: string) => finish(`${before}${name} `);
	const chip = (x: Chip) => () => {
		c.add(x);
		done();
	};
	const mode = (m: string) => () => {
		setMode(m);
		done();
	};
	const rows: Row[] =
		kind === "at"
			? atRows({ ...data, query, attach, chip, done, write })
			: kind === "slash"
				? slashRows({ query, before, skills: data.skills, write, mode })
				: [];

	const close = () => {
		setPlus(false);
		setSearch("");
		setDismissed(true);
	};

	function onKeyDown(e: React.KeyboardEvent) {
		if (
			e.key === "Backspace" &&
			!draft &&
			!(plus && search) &&
			c.chips.length &&
			e.target instanceof HTMLTextAreaElement
		) {
			c.dropLast();
			return true;
		}
		if (!kind) return false;
		if (e.key === "Escape") {
			close();
			return true;
		}
		return rows.length > 0 && nav.current(e);
	}

	const onSearch = (v: string) => {
		if (plus || !token) setSearch(v);
		else setDraft(`${draft.slice(0, token.start)}@${v.replace(/\s+/g, "-")}`);
	};

	return {
		open: !!kind,
		plus,
		chips: c.chips,
		togglePlus: () => {
			setDismissed(false);
			setSearch("");
			setPlus((p) => {
				if (p) focus();
				return !p;
			});
		},
		onType: () => {
			setDismissed(false);
			setPlus(false);
		},
		onKeyDown,
		compose: c.compose,
		pickedMcp: c.pickedMcp,
		pickedChats: c.pickedChats,
		clearChips: c.clear,
		chipList: c.chips.length ? (
			<ChipList chips={c.chips} onRemove={c.remove} />
		) : null,
		menu: kind ? (
			<MenuList
				rows={rows}
				nav={nav}
				reset={`${kind}:${query}`}
				search={
					kind === "at" ? (
						<AppSearch
							value={plus ? search : (token?.query ?? "")}
							onChange={onSearch}
							onKeyDown={onKeyDown}
							autoFocus={plus}
						/>
					) : null
				}
				status={data.status}
				onEnd={data.more}
				at={kind === "at"}
				query={query}
			/>
		) : null,
	};
}
