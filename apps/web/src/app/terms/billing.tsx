import { SIZES } from "@repo/shared/computer-sizes";
import { PACK, PAID, PLANS } from "@repo/shared/credits";
import { Mail } from "../legal-page";

const rates = Object.values(SIZES).map((s) => s.perMin);

// Terms: plans, credits, tax, refunds. Prices come from the code that charges them.
export const BillingTerms = () => (
	<ul>
		<li>
			Using agents needs a paid plan or bought credits; there is no free plan.
			Monthly prices in US dollars, before tax:{" "}
			{PAID.map((p) => `${PLANS[p].name} $${PLANS[p].price}`).join(", ")}. A
			pack of {PACK.credits.toLocaleString("en-US")} credits costs ${PACK.price}
			.
		</li>
		<li>
			<strong>Tax:</strong> any sales tax, VAT or GST for your country or state
			is added at checkout. You see the full amount before you pay.
		</li>
		<li>
			<strong>Credits</strong> pay for model replies, web search, media and the
			cloud computer. They have no cash value and cannot be sold or moved to
			another account.
		</li>
		<li>
			<strong>Cloud computer:</strong> it uses {Math.min(...rates)} to{" "}
			{Math.max(...rates)} credits a minute, depending on the size you pick,
			counted by the second while it is on. Nothing is charged while it is off.
			It draws from the same balance as chat and media, so using one leaves less
			for the others.
		</li>
		<li>
			Plan credits refill every month and do not roll over. Bought credit packs
			do not expire and are used after your plan's credits.
		</li>
		<li>
			Chat and media on your own model keys need no plan and cost no credits;
			your provider bills you. Web search, app actions, meetings and the cloud
			computer always use credits.
		</li>
		<li>
			When you run out, our models and paid tools stop until your credits refill
			or you add more. What runs on your own keys goes on.
		</li>
		<li>
			Payments are processed by Whop. Paid plans renew automatically every 30
			days until you cancel. You can cancel at any time; your plan and its
			credits stay until the end of the period you paid for.
		</li>
		<li>
			Upgrades apply at once: you pay the new plan's full price and a new
			monthly period starts that day. Credits left from your old plan are added
			to the new ones, and all of them expire at the end of the new period. Your
			old plan ends when the payment goes through and is not refunded.
		</li>
		<li>
			<strong>Moving to a lower plan:</strong> it starts at your next renewal,
			at that plan's price. Until then you keep your current plan and its
			credits; what is left of them expires that day. Nothing is charged when
			you ask for the switch, and you can undo it before the renewal. Cancelling
			your plan also cancels the switch.
		</li>
		<li>
			<strong>Refunds:</strong> payments are not refundable once their credits
			have been used. If a payment is refunded or charged back, its credits are
			taken back, and credits you already used become a negative balance that
			must be paid before agents run again. A full refund of your current plan,
			or a chargeback on any plan payment, ends the plan at once. Accounts with
			a chargeback can't make new purchases.
		</li>
		<li>If a renewal payment fails, your plan ends until one goes through.</li>
		<li>
			<strong>Price changes:</strong> we will tell you before a new price
			applies to your plan, so you can cancel first.
		</li>
		<li>
			Billing problem? Write to <Mail />. Nothing here takes away refund or
			cancellation rights the law gives you.
		</li>
	</ul>
);
