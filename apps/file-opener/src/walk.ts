// Goes through XML or a web page tag by tag. Whole parts can stay unread.
import { Parser } from "htmlparser2";

type Steps = {
	open?: (tag: string, attributes: Record<string, string>) => void;
	close?: (tag: string) => void;
	text?: (text: string) => void;
	/** Tags whose insides are not read at all. */
	skip?: string[];
	html?: boolean;
};

export function walk(
	source: string,
	{ open, close, text, skip = [], html }: Steps,
) {
	let deep = 0;
	const parser = new Parser(
		{
			onopentag(tag, attributes) {
				if (deep || skip.includes(tag)) deep++;
				else open?.(tag, attributes);
			},
			onclosetag(tag) {
				if (deep) deep--;
				else close?.(tag);
			},
			ontext(said) {
				if (!deep) text?.(said);
			},
		},
		{ xmlMode: !html, decodeEntities: true },
	);
	parser.end(source);
}
