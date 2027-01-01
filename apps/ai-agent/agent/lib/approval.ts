import { needsUser, slugsIn } from "@repo/shared/routines";
import type { ApprovalPolicy } from "eve";
import { adminUser } from "./admin";
import { callSlot } from "./calls";
import { toolStops, turnCredits } from "./credits";
import { exfilShaped } from "./exfil";
import { groupGate, isGroupChat } from "./group";
import {
	helperDone,
	helperSlot,
	MAX_ADMIN_HELPERS,
	MAX_HELPERS,
} from "./helpers";
import { NO_CREDITS } from "./media";
import { meetingWaits } from "./meeting/say";
import { modeOf } from "./mode";
import { copiesSkill, routineGate } from "./routine";
import { offInCall, onCall } from "./voice/call";

// Plan mode: read-only tools only (lib/mode.ts).
const PLAN_TOOLS = new Set([
	"web_search",
	"web_fetch",
	"ask_question",
	"find_my_skill",
	"get_tag_list",
	"find_skill",
	"get_skill",
	"load_skill",
	"read_skill_file",
	"search_skill",
	"time",
	"calculate",
	"meeting_notes",
	// Plan mode only gets its `find`.
	"records",
]);
const WRITE_TOOLS = new Set([
	"browser",
	"app",
	"share_file",
	"download_file",
	"delete_file",
	"extract_assets",
	"split_file",
	"file_tool",
	"media",
	"video",
	"song",
	"use_connector",
	"create_event_routine",
]);

// Which tool calls wait for the user, are denied, or run (Plan, Ask and Full modes; routines; groups).
export const approval: ApprovalPolicy = async (ctx) => {
	const { session, toolName } = ctx;
	if (toolStops(turnCredits.get(), toolName, ctx.toolInput))
		return { type: "denied", reason: NO_CREDITS };
	const gate = await routineGate(ctx);
	if (gate) return gate;
	// Asked for the stricter stage first, so the tools that are always on cost no database read.
	const stage =
		offInCall(toolName, "talking") && (await onCall(session.auth.current));
	if (stage && offInCall(toolName, stage))
		return {
			type: "denied",
			reason: "Off during a call. Do it after `voice` stop.",
		};
	const mode = modeOf(session);
	if (
		mode === "plan" &&
		!PLAN_TOOLS.has(toolName) &&
		!toolName.startsWith("eve__") &&
		// Group members inherit Plan mode, so a hand-off stays read-only.
		!(toolName === "agent" && (await isGroupChat(session)))
	) {
		return { type: "denied", reason: "Plan mode only reads the web." };
	}
	if (toolName === "agent") {
		const admin =
			(await isGroupChat(session)) || (await adminUser(session.auth.current));
		const full = helperSlot(
			ctx.callId,
			admin ? MAX_ADMIN_HELPERS : MAX_HELPERS,
		);
		if (full) return { type: "denied", reason: full };
		// After the slot, so a call denied for lack of a slot isn't counted in the group caps.
		const capped = await groupGate(ctx);
		if (capped) {
			helperDone(ctx.callId);
			return capped;
		}
	}
	// Last, so a call denied above never takes a slot.
	const busy = callSlot(ctx.callId);
	if (busy) {
		if (toolName === "agent") helperDone(ctx.callId);
		return { type: "denied", reason: busy };
	}
	// Every mode, Full included: a page or email the agent read could be steering it.
	// A long web_fetch URL can carry the user's data out (the "?d=<inbox>" trick): the user decides.
	if (toolName === "web_fetch" && exfilShaped(ctx.toolInput))
		return "user-approval";
	// Risky app verbs (send, delete, pay…, the routines' list) always wait for the user.
	if (
		(toolName.endsWith("COMPOSIO_MULTI_EXECUTE_TOOL") &&
			slugsIn(ctx.toolInput).some(needsUser)) ||
		(toolName === "use_connector" &&
			needsUser(
				String((ctx.toolInput as { tool?: unknown } | undefined)?.tool ?? ""),
			))
	)
		return "user-approval";
	if (
		mode === "ask" &&
		(toolName.startsWith("computer_") ||
			WRITE_TOOLS.has(toolName) ||
			copiesSkill(toolName, ctx.toolInput) ||
			(toolName === "voice" &&
				(ctx.toolInput as { action?: unknown } | undefined)?.action ===
					"start") ||
			(toolName === "meeting" &&
				(await meetingWaits(session.auth.current, ctx.toolInput))) ||
			// eve names connection tools `<connection>__<tool>`.
			toolName.endsWith("COMPOSIO_MULTI_EXECUTE_TOOL"))
	)
		return "user-approval";
	return undefined;
};
