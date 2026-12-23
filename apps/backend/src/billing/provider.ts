// Billing module: what a payment provider must do. Swap providers by writing one file in providers/
// and changing `provider` below; the credit rules (packages/shared/src/billing.ts) don't change.
import type { BillingEvent, Item } from "@repo/shared/billing";
import type { Plan } from "@repo/shared/credits";
import { whop } from "./providers/whop";

export type SubscriptionSnapshot = Extract<
	BillingEvent,
	{ type: "subscription" }
>;

export interface PaymentProvider {
	name: string;
	// Keys present: otherwise billing is off (404) and the app falls back to test payments or "Coming soon".
	// Webhooks and existing plans need only this, never `sells`: one missing plan must not stop renewals.
	ready(): boolean;
	// This item can be bought (its plan is set up at the provider).
	sells(item: Item): boolean;
	// Real money (not a sandbox).
	live(): boolean;
	// A hosted checkout for this user; `returnUrl` is where the buyer lands after paying. `upgrade`: a higher
	// plan bought at full price while on a lower one (its `paid` event has reason "upgrade"; the new
	// subscription's webhook ends the old one).
	checkout(
		userId: string,
		item: Item,
		returnUrl?: string,
		upgrade?: boolean,
	): Promise<string>;
	// Switch to `plan` at renewal; null clears a scheduled switch (only clearing is used: no downgrades).
	scheduleChange(
		subscriptionId: string,
		plan: Plan | null,
	): Promise<SubscriptionSnapshot>;
	// Cancel at the end of the period (true) or keep renewing (false).
	cancelAtPeriodEnd(
		subscriptionId: string,
		on: boolean,
	): Promise<SubscriptionSnapshot>;
	// Ends it now (after a full refund or a chargeback).
	cancelNow(subscriptionId: string): Promise<void>;
	// Verifies the signature (throws if wrong) and returns neutral events; [] for events we don't use.
	parseWebhook(
		body: string,
		headers: Record<string, string>,
	): Promise<BillingEvent[]>;
}

export const provider: PaymentProvider = whop;
