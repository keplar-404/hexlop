import { PACK } from "@repo/shared/credits";
import { unwrapWebhook } from "@whop/sdk/helpers";
import type { PaymentProvider } from "../provider";

import { client, membership, update, VARIANTS } from "./whop-client";
import { whopEvents } from "./whop-events";

// Pay-later methods cost us 15-25% of a sale, and Whop has no way to pass that on to the buyer.
const PAY_LATER =
	"addi affirm afterpay_clearpay alma billie capchase_pay card_installments_three card_installments_six card_installments_twelve claritypay flex_pay klarna klarna_pay_now kriya kueski mondu oney oney_3x oney_4x rechnung scalapay sequra sezzle splitit sunbit tabby tamara zip".split(
		" ",
	);

export const whop: PaymentProvider = {
	name: "whop",
	ready: () =>
		!!(
			process.env.WHOP_API_KEY &&
			process.env.WHOP_ACCOUNT_ID &&
			process.env.WHOP_WEBHOOK_SECRET &&
			process.env.WHOP_STANDARD_VARIANT &&
			process.env.WHOP_PREMIUM_VARIANT
		),
	sells: (item) => item === "pack" || !!VARIANTS()[item],

	live: () => process.env.WHOP_SANDBOX !== "1",

	async checkout(userId, item, returnUrl, upgrade) {
		const whopApi = client();
		// The pack is sold under the plans' product: its tax category decides the buyer's tax, and
		// without one Whop charges no tax at all in some places (New York, Bangladesh).
		const productId = async () =>
			(await whopApi.variants.retrieve({ id: String(VARIANTS().standard) }))
				.product?.id;
		const res = await whopApi.checkoutConfigurations.create({
			account_id: process.env.WHOP_ACCOUNT_ID,
			...(item === "pack"
				? {
						variant: {
							product_id: await productId(),
							visibility: "hidden",
							payment_method_configuration: {
								enabled: [],
								disabled: PAY_LATER,
								include_platform_defaults: true,
							},
							billing_type: "one_time",
							initial_price: PACK.price,
							currency: "usd",
							title: `${PACK.credits.toLocaleString("en-US")} credits`,
						},
					}
				: { variant_id: VARIANTS()[item] }),
			// Copied to the payment and the membership: the webhook reads whose it is.
			metadata: { userId, item, ...(upgrade ? { upgrade: true } : {}) },
			...(returnUrl ? { redirect_url: returnUrl } : {}),
		} as never);
		const url = (res as { purchase_url?: string | null }).purchase_url;
		if (!url) throw new Error("whop: checkout has no purchase_url");
		return url;
	},

	async scheduleChange(id, plan) {
		const snap = await update(id, {
			scheduled_variant_id: plan
				? VARIANTS()[plan as keyof ReturnType<typeof VARIANTS>]
				: null,
		});
		// Not in the SDK's types: if Whop ever ignores it, the buyer must not be told they switched.
		if (snap.scheduledPlan !== plan)
			throw new Error(`whop: ${id} did not schedule ${plan}`);
		return snap;
	},
	cancelAtPeriodEnd: (id, on) => update(id, { cancel_at_period_end: on }),
	async cancelNow(id) {
		try {
			await client().memberships.cancel({ id });
		} catch (e) {
			// Asked again after it already ended: done.
			if ((await membership(id)).active) throw e;
		}
	},

	async parseWebhook(body, headers) {
		const event = unwrapWebhook<{
			type: string;
			data: Record<string, unknown>;
		}>(body, { headers, key: process.env.WHOP_WEBHOOK_SECRET });
		try {
			return await whopEvents(event.type, event.data);
		} catch (e) {
			throw new Error(
				`${event.type} ${String(event.data?.id)}: ${(e as Error).message}`,
			);
		}
	},
};
