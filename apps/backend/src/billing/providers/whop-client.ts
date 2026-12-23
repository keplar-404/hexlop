import type { Plan } from "@repo/shared/credits";
import { WhopClient, WhopEnvironment } from "@whop/sdk";
import type { SubscriptionSnapshot } from "../provider";

const env = () =>
	process.env.WHOP_SANDBOX === "1"
		? WhopEnvironment.Sandbox
		: WhopEnvironment.Production;
export const client = () =>
	new WhopClient({ token: process.env.WHOP_API_KEY, environment: env() });

export const VARIANTS = () => ({
	starter: process.env.WHOP_STARTER_VARIANT,
	standard: process.env.WHOP_STANDARD_VARIANT,
	premium: process.env.WHOP_PREMIUM_VARIANT,
});
export const planOf = (variantId: unknown): Plan | undefined =>
	(Object.entries(VARIANTS()) as [Plan, string | undefined][]).find(
		([, v]) => v && v === variantId,
	)?.[0];

// Money is `{ amount: "10.00" }` on current API versions, a number on older webhook pins.
export const money = (m: unknown) =>
	Number(
		typeof m === "object" && m !== null
			? (m as { amount?: unknown }).amount
			: m,
	);

export type Membership = Record<string, unknown>;
export const snapshot = (m: Membership): SubscriptionSnapshot => {
	const meta = (m.metadata ?? {}) as { userId?: unknown };
	return {
		type: "subscription",
		subscriptionId: String(m.id),
		userId: typeof meta.userId === "string" ? meta.userId : undefined,
		plan: planOf(m.variant_id),
		// past_due is Whop's grace period after a failed payment: still theirs until it ends.
		active: ["active", "trialing", "past_due"].includes(String(m.status)),
		cancelAtPeriodEnd: m.cancel_at_period_end === true,
		scheduledPlan: m.scheduled_variant_id
			? (planOf(m.scheduled_variant_id) ?? null)
			: null,
		periodEnd: m.current_period_end
			? new Date(String(m.current_period_end))
			: null,
	};
};
export const membership = async (id: string) =>
	snapshot(
		(await client().memberships.retrieve({ id })) as unknown as Membership,
	);
export const update = async (id: string, body: Record<string, unknown>) =>
	snapshot(
		(await client().memberships.update({
			id,
			...body,
		} as never)) as unknown as Membership,
	);
