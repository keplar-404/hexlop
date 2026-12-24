import { runOnComputer } from "@repo/shared/computer-run";
import { appUserId, db } from "./db";

type Ctx = {
	session: { id: string; auth: { current: Parameters<typeof appUserId>[0] } };
};

export function onComputer(
	ctx: Ctx,
	command: string,
	opts?: Parameters<typeof runOnComputer>[4],
) {
	const userId = appUserId(ctx.session.auth.current);
	if (!userId) throw new Error("Sign in to use your computer.");
	return runOnComputer(db(), userId, ctx.session.id, command, opts);
}

type StepOptions = Parameters<typeof runOnComputer>[4] & { before?: string };

// One screen per agent, shared by its apps and its browser: steps run one at a time.
// -o: the lock must not leak into a daemon the command starts.
export const desktopStep = (
	ctx: Ctx,
	command: string,
	{ before = "", ...opts }: StepOptions,
) =>
	onComputer(
		ctx,
		`export HEXLOP_SESSION=${JSON.stringify(`hexlop-${ctx.session.id}`)}
${before}flock -o -w 90 -E 75 /tmp/hexlop-app-$USER.lock ${command} || { s=$?; [ $s = 75 ] && echo "Another desktop step of yours is still running. Try again in a moment." >&2; exit $s; }`,
		opts,
	);
