import { type Link, messengerLink } from "@repo/shared/messengers";
import { and, eq } from "drizzle-orm";
import { db } from "../db";

// What the person picked with the bot's buttons.
export const save = (
	link: Link,
	set: Partial<Pick<Link, "agentId" | "mode" | "model" | "picks">>,
) =>
	db()
		.update(messengerLink)
		.set(set)
		.where(
			and(
				eq(messengerLink.provider, link.provider),
				eq(messengerLink.externalId, link.externalId),
			),
		);
