import { setCapped } from "@repo/shared/capped";
import { overLimit } from "@repo/shared/rate-limit";
import {
	ownAgent,
	routineCapError,
	runById,
	runOfSession,
} from "@repo/shared/routine-queries";
import { needsUser, slugsIn } from "@repo/shared/routines";
import { appUserId, db } from "./db";
import { exfilShaped } from "./exfil";

type Session = {
	id: string;
	auth: {
		current?: {
			authenticator: string;
			principalId: string;
			attributes: Record<string, unknown>;
		} | null;
	};
};
export type Run = Awaited<ReturnType<typeof runOfSession>> | null;

const TTL = 60_000;
const MAX = 2_000;
const seen = new Map<string, { at: number; run: Run }>();

export async function routineRunOf(session: Session): Promise<Run> {
	const hit = seen.get(session.id);
	if (hit && Date.now() - hit.at < TTL) return hit.run;
	const userId = appUserId(session.auth.current);
	if (!userId) return null;
	const runId = session.auth.current?.attributes.routineRun;
	const run =
		(typeof runId === "string" ? await runById(db(), runId, userId) : null) ??
		(await runOfSession(db(), session.id));
	// Only the user's own run, never someone else's routine.
	// eve's ctx.memo only keeps JSON values.
	const own: Run =
		run && run.run.userId === userId ? JSON.parse(JSON.stringify(run)) : null;
	setCapped(seen, session.id, { at: Date.now(), run: own }, MAX);
	return own;
}

export const forgetRoutineRun = (sessionId: string) => seen.delete(sessionId);

const EVENT_OFF = new Set(
	// web_fetch: an address of an outsider's choosing can carry out what the run read (mail, the file library).
	"web_fetch browser app agent create_agent edit_agent delete_agent routine connect_app delete_file download_file share_file extract_assets split_file file_tool file_for_app voice power_on_computer power_off_computer".split(
		" ",
	),
);

// Copies the skill to the computer, which turns it on.
export const copiesSkill = (tool: string, input?: unknown) =>
	tool === "get_skill" &&
	!!(input as { to_computer?: unknown } | undefined)?.to_computer;

// Everything that reaches the computer: reading one of its files (`path`) starts it too.
export const offInEvents = (tool: string, input?: unknown) =>
	EVENT_OFF.has(tool) ||
	tool.startsWith("computer_") ||
	copiesSkill(tool, input) ||
	((tool === "view_file" || tool === "media") &&
		!!(input as { path?: unknown } | undefined)?.path);

// These wait for the user's answer. In a run nobody sees them, so it would stay "running" for ever.
export const waitsForUser = (tool: string, input?: unknown) =>
	tool === "ask_question" ||
	tool === "connect_app" ||
	// Memory changes always ask the user (memory/*.ts).
	tool === "delete_records" ||
	tool === "profile__update" ||
	tool === "profile__business" ||
	tool === "chat__update" ||
	(tool === "web_fetch" && exfilShaped(input));

export async function routineGate(ctx: {
	session: Session;
	toolName: string;
	toolInput?: unknown;
}) {
	// An event run reads outsiders' text with nobody watching.
	if (
		offInEvents(ctx.toolName, ctx.toolInput) &&
		(await routineRunOf(ctx.session))?.run.trigger === "event"
	)
		return {
			type: "denied" as const,
			reason: `${ctx.toolName} is off in runs started by an app event.`,
		};
	if (waitsForUser(ctx.toolName, ctx.toolInput)) {
		const run = (await routineRunOf(ctx.session))?.run;
		// A finished run is a chat the user has open, so it may ask.
		if (run && !run.endedAt)
			return {
				type: "denied" as const,
				reason:
					"This is an unattended routine run: nobody can answer now. If the user must do something, save it with request_approval (without `action`), then finish the rest and report.",
			};
	}
	const gated =
		ctx.toolName.endsWith("COMPOSIO_MULTI_EXECUTE_TOOL") ||
		ctx.toolName === "use_connector";
	if (!gated) return undefined;
	const blocked = slugsIn(ctx.toolInput).filter(needsUser);
	if (!blocked.length || !(await routineRunOf(ctx.session))) return undefined;
	return {
		type: "denied" as const,
		reason: `This is an unattended routine run: ${blocked.join(", ")} needs the user. Call request_approval with this exact tool and arguments instead.`,
	};
}

// The agent a new routine belongs to: the chat it was asked in, if it is the user's own agent.
// Never taken from the model's input, so an injected prompt can't pick another chat.
export async function newRoutineOwner(auth: Session["auth"]["current"]) {
	const userId = appUserId(auth);
	const agentId = auth?.attributes.chat;
	if (!userId || typeof agentId !== "string")
		return { error: "Routines can be made only from an agent's chat." };
	if (!(await ownAgent(db(), userId, agentId)))
		return { error: "Routines can be made only from an agent's chat." };
	// Spam guard, shared with the web app's New routine (apps/backend/src/routines.ts).
	if (await overLimit(db(), `routine-create:${userId}`, 20, 3_600_000))
		return { error: "Too many new routines this hour. Try again later." };
	const full = await routineCapError(db(), userId, agentId);
	if (full) return { error: full };
	return { userId, agentId };
}
