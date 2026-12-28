import { createHash } from "node:crypto";
import type { Link } from "@repo/shared/messengers";
import {
	type Choice,
	choicesOf,
	currentOf,
	KINDS,
	type Kind,
	readLists,
} from "./model-choices";
import type { Button } from "./outlet";
import { save } from "./save-link";

export type Menu = { text: string; buttons: Button[][] };

// ponytail: 40 a page (Telegram allows 100 buttons); add a search if own keys make lists too long.
const PAGE = 40;

// Telegram allows 64 bytes behind a button, and model ids can be longer.
const short = (id: string) =>
	createHash("sha256").update(id).digest("base64url").slice(0, 16);

export const isKind = (v: string): v is Kind => Object.hasOwn(KINDS, v);

const row = (text: string, data: string): Button[] => [
	{ text, callback_data: `o:${data}` },
];

// The first screen: every kind with what is picked now. A kind with nothing to choose is left out.
export function overview(
	choices: Record<Kind, Choice[]>,
	current: Record<Kind, string | undefined>,
): Menu {
	const kinds = (Object.keys(KINDS) as Kind[]).filter((k) => choices[k].length);
	return {
		text: "Your models here. Press one to change it.",
		buttons: kinds.map((k) => {
			const now = choices[k].find((c) => c.id === current[k]);
			return row(
				`${KINDS[k]}: ${now?.name ?? current[k] ?? "Default"}`,
				`${k}:0`,
			);
		}),
	};
}

export function page(
	kind: Kind,
	choices: Choice[],
	current: string | undefined,
	at: number,
): Menu {
	const shown = choices.slice(at * PAGE, (at + 1) * PAGE);
	return {
		text: `${KINDS[kind]}: choose one.`,
		buttons: [
			...shown.map((c) =>
				row(
					c.id === current ? `✓ ${c.name}` : c.name,
					`${kind}=${short(c.id)}`,
				),
			),
			...(choices.length > (at + 1) * PAGE
				? [row("More ›", `${kind}:${at + 1}`)]
				: []),
			at ? row("‹ Back", `${kind}:${at - 1}`) : row("‹ Back", ""),
		],
	};
}

export const chosen = (choices: Choice[], code: string) =>
	choices.find((c) => short(c.id) === code);

export async function modelMenu(link: Link): Promise<Menu> {
	const lists = await readLists(link.userId);
	return overview(choicesOf(link, lists), currentOf(link));
}

// A press in the menu: opens a list, or saves a pick and shows the first screen again.
// Null: the choice isn't there any more.
export async function pressModel(link: Link, data: string) {
	if (!data) return modelMenu(link);
	const [, kind = "", sign, value] =
		/^([a-z]+)([:=])([\w-]+)$/.exec(data) ?? [];
	if (!isKind(kind)) return null;
	const lists = await readLists(link.userId);
	const choices = choicesOf(link, lists);
	if (sign === ":")
		return page(kind, choices[kind], currentOf(link)[kind], Number(value) || 0);
	const pick = chosen(choices[kind], value);
	if (!pick) return null;
	const set =
		kind === "chat"
			? { model: pick.id }
			: { picks: { ...link.picks, [kind]: pick.id } };
	await save(link, set);
	const now = { ...link, ...set };
	return overview(choicesOf(now, lists), currentOf(now));
}
