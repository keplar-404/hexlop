import { call } from "eve/events";
import { defineHook } from "eve/hooks";
import { callDone, callsReset } from "../lib/calls";
import { helperDone } from "../lib/helpers";

export default defineHook({
	events: {
		"turn.started"() {
			callsReset();
		},
		"call.settled"(event, ctx) {
			callDone(event.data.callId);
			if (call(ctx.view, event.data.callId)?.name === "agent")
				helperDone(event.data.callId);
		},
	},
});
