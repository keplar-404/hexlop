import { toast } from "sonner";
import { api } from "@/lib/api";
import type { AgentFields } from "./agent-form";

// agent_event.line is int4: a bigger number makes Postgres fail.
const NO_EVENTS = "2147483647";

// The chat's agent fields, without its events. Undefined when it could not load.
export const fetchAgent = (id: string) =>
	api.api.chats[":id"]
		.$get({ param: { id }, query: { after: NO_EVENTS } })
		.then((r) => (r.ok ? r.json() : undefined))
		.catch(() => undefined);

// Saves the agent; shows the error and returns false when it fails.
export async function saveAgent(
	id: string,
	{ memory, ...fields }: AgentFields,
	was: string | undefined,
) {
	// Memory only when changed, with what it was, so a newer agent save isn't overwritten.
	const json =
		memory !== undefined && was !== undefined && memory !== was
			? { ...fields, memory, memoryWas: was }
			: fields;
	const res = await api.api.chats[":id"]
		.$patch({ param: { id }, json })
		.catch(() => undefined);
	if (res?.status === 409) {
		toast.error(
			"The agent changed its memory meanwhile. Reopen and try again.",
		);
		return false;
	}
	if (!res?.ok) {
		toast.error("Could not save the changes.");
		return false;
	}
	return true;
}
