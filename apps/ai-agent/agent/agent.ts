import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { OutOfCredits } from "@repo/shared/credits";
import { findModel, pickEffort } from "@repo/shared/models";
import { decryptKey } from "@repo/shared/provider-keys";
import {
	parseRef,
	providerModels,
	resolveModel,
} from "@repo/shared/provider-refs";
import { needsUser, slugsIn } from "@repo/shared/routines";
import { defineAgent, defineDynamic } from "eve";
import { adminUser } from "./lib/admin";
import { callSlot } from "./lib/calls";
import { turnCredits } from "./lib/credits";
import { appUserId } from "./lib/db";
import { exfilShaped } from "./lib/exfil";
import { groupGate, isGroupChat } from "./lib/group";
import {
	helperDone,
	helperSlot,
	MAX_ADMIN_HELPERS,
	MAX_HELPERS,
} from "./lib/helpers";
import { modeOf } from "./lib/mode";
import { savedCreds } from "./lib/own";
import { userModel } from "./lib/providers";
import { routineGate } from "./lib/routine";

const openrouter = createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });

// Plan mode: read-only tools only (lib/mode.ts).
const PLAN_TOOLS = new Set([
	"web_search",
	"web_fetch",
	"ask_question",
	"find_skill",
	"load_skill",
	"read_skill_file",
	"search_skill",
	"time",
	"calculate",
]);
const WRITE_TOOLS = new Set([
	"browser",
	"app",
	"share_file",
	"download_file",
	"delete_file",
	"media",
	"video",
	"use_connector",
	"create_event_routine",
]);

export default defineAgent({
	model: defineDynamic(async (ctx) => {
		const attrs = ctx.session.auth.current?.attributes ?? {};
		// Credits module: hooks/credits.ts reserved this turn's credits; none left stops the next model call.
		const held = turnCredits.get();
		if (held.payer && held.out) throw new OutOfCredits();
		const own = parseRef(attrs.model);
		if (own) {
			const userId = appUserId(ctx.session.auth.current);
			if (!userId) throw new Error("Sign in to use your own providers.");
			// Memo keeps only sealed secrets; decrypt on each call.
			const saved = await ctx.memo(
				["provider-key", own.provider.id, ctx.turn?.id ?? null],
				() => savedCreds(userId, own.provider.id),
			);
			if (!saved)
				throw new Error(
					`Add your ${own.provider.name} details in Settings > Model providers.`,
				);
			const model = providerModels(own.provider, saved.config).find(
				(m) => m.id === own.model.id,
			);
			if (!model)
				throw new Error(
					`${own.model.id} isn't one of your ${own.provider.name} models.`,
				);
			return {
				model: await userModel(own.provider, model, {
					secret: JSON.parse(decryptKey(userId, own.provider.id, saved.sealed)),
					config: saved.config,
				}),
				reasoning:
					pickEffort(resolveModel(attrs.model), attrs.reasoning) ??
					"provider-default",
				modelContextWindowTokens: model.contextWindow,
			};
		}
		const model = findModel(attrs.model);
		return {
			model: openrouter(model.id, {
				...(model.id.startsWith("anthropic/")
					? { cache_control: { type: "ephemeral" as const } }
					: {}),
				// session_id pins one provider so its prompt cache stays warm.
				extraBody: { session_id: ctx.session.id },
			}),
			reasoning: pickEffort(model, attrs.reasoning) ?? "provider-default",
			modelContextWindowTokens: model.contextWindow,
		};
	}),
	approval: async (ctx) => {
		const { session, toolName } = ctx;
		const gate = await routineGate(ctx);
		if (gate) return gate;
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
				// eve names connection tools `<connection>__<tool>`.
				toolName.endsWith("COMPOSIO_MULTI_EXECUTE_TOOL"))
		)
			return "user-approval";
		return undefined;
	},
	experimental: { workflow: { retention: 0 } },
	limits: {
		sessionTimeoutMs: 2 * 24 * 60 * 60_000,
		// Asks the user to approve more tokens mid-chat; spending itself is capped per user by credit holds.
		sessionUsage: ({ total, window }) => {
			const used = total.inputTokens - total.cacheReadTokens;
			const approvedAt = used - (window.inputTokens - window.cacheReadTokens);
			let next = 200_000;
			while (next <= approvedAt) next *= 2;
			return used >= next;
		},
	},
});
