// Plays the storage for the tests, and starts the server they ask.
import type { Opened, Page } from "@repo/shared/file-opener";

const TOKEN = "test";
export const files: Record<string, string | Blob | Uint8Array> = {};
export const stored = new Map<string, Uint8Array>();
export const called: string[] = [];

const storage = Bun.serve({
	port: 0,
	hostname: "127.0.0.1",
	async fetch(req) {
		const name = new URL(req.url).pathname.slice(1);
		called.push(name);
		if (req.method === "PUT") stored.set(name, await req.bytes());
		const file = files[name] ?? stored.get(name);
		return new Response(file as string, { status: file ? 200 : 404 });
	},
});
export const address = String(storage.url);

const free = Bun.serve({ port: 0, fetch: () => new Response() });
const server = `http://127.0.0.1:${free.port}`;
free.stop(true);
const child = Bun.spawn(
	[process.execPath, `${import.meta.dir}/../src/server.ts`],
	{
		env: {
			...process.env,
			OPENER_TOKEN: TOKEN,
			PORT: new URL(server).port,
		},
		stdio: ["ignore", "inherit", "inherit"],
	},
);
for (let i = 0; i < 100; i++) {
	if (await fetch(server).catch(() => null)) break;
	await Bun.sleep(100);
}
export const stop = () => {
	child.kill();
	storage.stop(true);
};

export const ask = (path: string, body: object, token = TOKEN) =>
	fetch(`${server}${path}`, {
		method: "POST",
		headers: { authorization: `Bearer ${token}` },
		body: JSON.stringify(body),
	});
const read = <T>(path: string, body: object) =>
	ask(path, body).then((r) => r.json() as Promise<T>);

export const open = (name: string, password?: string) =>
	read<Opened>("/open", {
		url: `${address}${name}`,
		put: `${address}view-${name}`,
		name,
		password,
	});
export const draw = async (name: string, count = 1) =>
	(
		await read<{ pages: Page[] }>("/draw", {
			url: `${address}${name}`,
			start: 1,
			count,
		})
	).pages;
export const words = async (name: string) => {
	const r = await open(name);
	return "blocks" in r ? r.blocks.map((b) => b.text).join("\n") : r;
};
