import type { SavedFile } from "../files";

export type Button =
	| { text: string; callback_data: string }
	| { text: string; url: string };

// How one messenger shows things to one person. What is shown is the same for all of them.
export type Outlet = {
	say(markdown: string, buttons?: Button[][]): Promise<unknown>;
	// `page`: the chat on the website, for a file too big to send.
	file(file: SavedFile, page: string | null): Promise<unknown>;
	busy(): Promise<unknown>;
	idle(): Promise<unknown>;
	// How a command is typed there: /model, or /hexlop model.
	typed(command: string): string;
};
