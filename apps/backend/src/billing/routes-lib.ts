import { HOME } from "@repo/shared/paths";
import { webUrl } from "../auth";
import { provider } from "./provider";

// Providers only send buyers back to https (production). On http://localhost the buyer stays on the
// provider's success page and comes back by hand; the webhook still adds the credits.
export const RETURN = webUrl.startsWith("https://")
	? `${webUrl}${HOME}?billing=paid`
	: undefined;

// The provider's own id from our `${provider}:${id}` row id.
export const raw = (rowId: string) => rowId.slice(provider.name.length + 1);

export const off = { error: "Payments are off." } as const;
