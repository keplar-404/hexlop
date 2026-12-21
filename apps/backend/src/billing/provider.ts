// Billing module: what a payment provider must do. Swap providers by writing one file in providers/
// and changing `provider` below; the credit rules (packages/shared/src/billing.ts) don't change.
import type { BillingEvent, Item } from "@repo/shared/billing";
import type { Plan } from "@repo/shared/credits";
import { whop } from "./providers/whop";

export type SubscriptionSnapshot = Extract<
	BillingEvent,
	{ type: "subscription" }
>;

// The provider can't charge a mid-period upgrade: the route schedules it for the renewal instead.
export class UpgradeUnavailable extends Error {}

export interface PaymentProvider {
	name: string;
	// Keys present: otherwise checkout is off (404) and the app falls back to test payments or "Coming soon".
	ready(): boolean;
	// Real money (not a sandbox).
	live(): boolean;
	// A hosted checkout for this user; `returnUrl` is where the buyer lands after paying.
	checkout(userId: string, item: Item, returnUrl?: string): Promise<string>;
	// Paid plan → higher paid plan now, charging the prorated difference (a `paid` event with reason "upgrade" follows).
	upgradeNow(subscriptionId: string, plan: Plan): Promise<SubscriptionSnapshot>;
	// Switch to `plan` at renewal; null clears a scheduled switch.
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
