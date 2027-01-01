// Each file is handled in a process of its own, so one that makes it crash or hang takes nothing else with it.
// The process gets the file on its standard input and gives the answer on its output: it needs no folder, no
// secret and no network, and on Linux it can't have them.
import type { Ask } from "./server";

const MAX_FILE = 400 * 1024 * 1024;
const TIME = 240_000;
const FIRST_USER = 20_000;

// These calls fail in the process and all it starts. Needs no rights, unlike a network of its own, which
// containers forbid.
const CUT =
	"enosys -s connect -s sendto -s sendmsg -s sendmmsg -s io_uring_setup".split(
		" ",
	);
const asUser = (user: number) => [
	"setpriv",
	`--reuid=${user}`,
	`--regid=${user}`,
	"--clear-groups",
	"--no-new-privs",
];
const works = (words: string[]) => {
	try {
		return Bun.spawnSync([...words, "true"]).success;
	} catch {
		return false;
	}
};
const linux = process.platform === "linux";
const root = linux && process.getuid?.() === 0 && works(asUser(FIRST_USER));
const cut = linux && works(CUT);
console.log(
	`each file: ${root ? "a user of its own" : "our own user"}, network ${cut ? "cut off" : "NOT cut off (fine on your own computer)"}`,
);

const refused = (error: string) => ({ error });
const PDF = { "content-type": "application/pdf" };
let count = 0;

export async function handle(job: "open" | "draw", ask: Ask) {
	const { url, put, ...rest } = ask;
	const file = await fetch(url, { signal: AbortSignal.timeout(TIME) });
	if (!file.ok || !file.body) throw new Error(`the file: ${file.status}`);
	const child = Bun.spawn(
		[
			...(root ? asUser(FIRST_USER + (count++ % 30_000)) : []),
			...(cut ? CUT : []),
			process.execPath,
			`${import.meta.dir}/one.ts`,
			job,
		],
		{
			stdin: "pipe",
			stdout: "pipe",
			stderr: "ignore",
			// Only this: our own environment holds the token.
			env: { PATH: process.env.PATH, HOME: "/tmp", TMPDIR: "/tmp" },
			cwd: import.meta.dir,
		},
	);
	let why = "unreadable";
	const stop = (reason: string) => {
		why = reason;
		child.kill("SIGKILL");
	};
	const timer = setTimeout(() => stop("too-big"), TIME);
	try {
		const answer = new Response(child.stdout).bytes();
		// The password goes this way too: the list of processes would show it.
		child.stdin.write(`${JSON.stringify(rest)}\n`);
		let size = 0;
		for await (const part of file.body) {
			size += part.length;
			if (size > MAX_FILE) stop("too-big");
			if (child.killed) break;
			child.stdin.write(part);
			await child.stdin.flush();
		}
		await child.stdin.end();
		const out = await answer;
		if ((await child.exited) !== 0) {
			console.error(`${job} failed: ${why}`);
			return job === "open" ? refused(why) : { pages: nothing(ask) };
		}
		const end = out.indexOf(10);
		const view = out.subarray(end + 1);
		if (view.length) {
			if (!put) throw new Error("no place for the PDF");
			const r = await fetch(put, { method: "PUT", body: view, headers: PDF });
			if (!r.ok) throw new Error(`storing the PDF: ${r.status}`);
		}
		return JSON.parse(new TextDecoder().decode(out.subarray(0, end)));
	} finally {
		clearTimeout(timer);
		child.kill("SIGKILL");
	}
}

const nothing = ({ start, count }: Ask) =>
	Array.from({ length: count }, (_, i) => ({
		image: "",
		text: "",
		blank: false,
		page: start + i,
	}));
