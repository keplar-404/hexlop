import { agentEvent } from "@repo/shared/schema";
import { defineHook } from "eve/hooks";
import { appUserId, db } from "../lib/db";
import { withoutPageText } from "../lib/page-text";
import { persistently } from "../lib/persistently";
import { storable } from "../lib/storable";

type Row = typeof agentEvent.$inferInsert;

let rows: Row[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

function flush() {
	clearTimeout(timer);
	timer = undefined;
	const batch = rows;
	rows = [];
	if (batch.length === 0) return Promise.resolve(true);
	// Never throws: a failed copy must not break the chat. Rows already saved are skipped on a retry.
	return persistently(`agent_event insert failed ${batch.length}`, () =>
		db().insert(agentEvent).values(batch).onConflictDoNothing(),
	);
}

const SETTLED = new Set([
	"turn.settled",
	"turn.paused",
	"interaction.opened",
	"session.ended",
]);

export default defineHook({
	events: {
		"*"(event, ctx) {
			// ctx is invalid after the handler returns.
			rows.push({
				sessionId: ctx.session.id,
				line: ctx.position.line,
				index: ctx.position.index,
				userId: appUserId(ctx.session.auth.initiator),
				type: event.type,
				scope: ("scope" in event ? event.scope : undefined) ?? {},
				data: storable(withoutPageText(event.data) ?? null),
			});
			if (SETTLED.has(event.type) || rows.length >= 100)
				return flush().then(() => {});
			// Not awaited: a crash loses at most the last second of a turn.
			timer ??= setTimeout(flush, 1000);
		},
	},
});
