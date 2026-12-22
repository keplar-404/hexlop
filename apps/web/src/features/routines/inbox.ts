import { api } from "@/lib/api";
import { json, load, useEntry } from "./routine-store";

// Every routine draft waiting on the user (GET /api/routines/approvals), shared by the
// sidebar's "Needs you" inbox and each agent's chat.
type InboxRes = Awaited<
	ReturnType<
		Awaited<ReturnType<typeof api.api.routines.approvals.$get>>["json"]
	>
>;
export type Draft = InboxRes["approvals"][number];

const fetchDrafts = () =>
	api.api.routines.approvals.$get().then((r) => json<InboxRes>(r));
// Refetched on focus and every 2 minutes while shown: drafts come from runs in the background.
export const useDrafts = () =>
	useEntry("approvals", fetchDrafts, () => 120_000);
export const refreshDrafts = () => void load("approvals", fetchDrafts, true);
