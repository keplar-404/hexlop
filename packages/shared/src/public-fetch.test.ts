import { expect, test } from "bun:test";
import { createServer } from "node:net";
import { pinnedFetch } from "./public-fetch";

// A name that was public when first checked and is private when connecting (DNS rebinding). Under Bun,
// which runs the backend: its own copy of undici skips this check.
test("the connection itself refuses a private address", async () => {
	let reached = 0;
	const server = createServer((socket) => {
		reached++;
		socket.destroy();
	}).listen(0, "127.0.0.1");
	await new Promise((done) => server.once("listening", done));
	const { port } = server.address() as { port: number };
	const error = await pinnedFetch(`https://localhost:${port}/`).catch((e) => e);
	server.close();
	expect(String(error.cause)).toContain("not a public address");
	expect(reached).toBe(0);
});
