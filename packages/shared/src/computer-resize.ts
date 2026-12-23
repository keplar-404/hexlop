// Changes a computer's size. E2B can't resize one (its resizable templates are a private beta), so this
// boots a new one, copies /home and the installed packages over, and drops the old one last:
// if anything fails before the switch, the old computer is still there, untouched.
// ponytail: replace the copy with connect({ onResume: { cpuCount, memoryMB } }) once E2B enables it for us.
import { eq } from "drizzle-orm";
import { billComputer } from "./computer-billing";
import { boot } from "./computer-boot";
import {
	type claimMove,
	keepMove,
	LEASE_MS,
	OPEN_HOME,
	removeLeftovers,
} from "./computer-move";
import type { Size } from "./computer-sizes";
import { type Desktop, ensureStream } from "./computer-stream";
import { IDLE_MS } from "./credit-holds";
import { userCredit } from "./credits";
import type { Db } from "./db";

const MOVE_MS = 15 * 60_000; // the longest one step may take
const ROOT = { user: "root", timeoutMs: MOVE_MS } as const;

// Prints the agents' user names, then "--", then the packages installed by hand.
// 700 on /home keeps a step that is still arriving from writing to files already copied.
// The lock lets a desktop that is still starting finish first.
const PACK = `set -euo pipefail
exec 9>/var/lib/hexlop/.lock; flock 9
users=$(getent passwd | cut -d: -f1 | grep -xE 'a[0-9a-f]{10}' || true)
chmod 700 /home
for u in $users; do pkill -u "$u" || true; done
pkill -x chrome || true; sleep 1
cd / && tar --warning=no-file-changed --exclude='Singleton*' --exclude='home/*/.cache' -I 'gzip -1' -cf /tmp/hexlop-move.tgz home || [ $? = 1 ]
curl -sSf -o /dev/null -F 'file=@/tmp/hexlop-move.tgz' "$MOVE_URL"
echo "$users"; echo --; apt-mark showmanual`;

const UNPACK = `set -euo pipefail
sed '/^--$/,$d' /tmp/hexlop-move.txt | grep -xE 'a[0-9a-f]{10}' | while read -r u; do id -u "$u" >/dev/null 2>&1 || useradd -M -s /bin/bash -G hexlop "$u"; done || true
pkill -u user || true; sleep 1
tar -C / -xpzf /tmp/hexlop-move.tgz && chmod 755 /home && rm -f /tmp/hexlop-move.tgz
more=$(sed '1,/^--$/d' /tmp/hexlop-move.txt | grep -xE '[a-z0-9][a-z0-9+.-]+' | sort | comm -23 - <(apt-mark showmanual | sort) || true)
if [ -n "$more" ]; then apt-get update -qq || true; for p in $more; do DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends -- "$p" >/dev/null 2>&1 || echo "not installed: $p"; done; fi`;

// Run after claimMove; takes a minute or more.
export async function resizeComputer(
	db: Db,
	row: NonNullable<Awaited<ReturnType<typeof claimMove>>>,
	size: Size,
) {
	const { Sandbox } = await import("@e2b/desktop");
	const { userId } = row;
	const started = Date.now();
	let old: Desktop | undefined;
	let next: Desktop | undefined;
	const lock = keepMove(db, row, () =>
		[old, next].flatMap((s) => (s ? [s.sandboxId] : [])),
	);
	try {
		await removeLeftovers(userId, row.sandboxId);
		old = await Sandbox.connect(row.sandboxId, { timeoutMs: LEASE_MS });
		next = await boot(userId, size, LEASE_MS, row.sandboxId);
		const url = await next.uploadUrl("/tmp/hexlop-move.tgz", { user: "root" });
		const packed = await old.commands.run(PACK, {
			...ROOT,
			envs: { MOVE_URL: url },
		});
		await next.files.write("/tmp/hexlop-move.txt", packed.stdout, ROOT);
		await next.commands.run(UNPACK, ROOT);
		await ensureStream(next, row.streamPassword, row.streamKey ?? "");
		// Bill the old one's last run while the row still points at it (E2B records it a moment later).
		const was = old;
		old = undefined; // not renewed any more: that would fail on a paused computer
		await was.pause();
		for (let i = 0; i < 5; i++) {
			await new Promise((r) => setTimeout(r, 3_000));
			if ((await billComputer(db, userId)) >= started) break;
		}
		// Still locked until the old one is gone: a crash here leaves it to repairMove.
		await lock.set({ sandboxId: next.sandboxId, size });
	} catch (error) {
		await lock.stop();
		await next?.kill().catch(() => {});
		await Sandbox.connect(row.sandboxId, { timeoutMs: IDLE_MS })
			.then((s) => s.commands.run(OPEN_HOME, ROOT))
			.catch(() => {});
		await lock.set({ movingUntil: null }).catch(() => {});
		throw error;
	}
	// Kept as their pick, for a computer that ever has to be made again.
	await db
		.update(userCredit)
		.set({ computerSize: size })
		.where(eq(userCredit.userId, userId))
		.catch((e) => console.error("size pick not saved", e));
	await Sandbox.kill(row.sandboxId).catch((e) =>
		console.error("old computer not removed", row.sandboxId, e),
	);
	await lock.stop();
	await next.setTimeout(IDLE_MS).catch(() => {});
	await lock.set({ movingUntil: null });
}
