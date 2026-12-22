// Setup shared by the billing test files.
export async function billingSetup() {
	const dbUrl = process.env.TEST_DATABASE_URL;
	const users: string[] = [];
	const newUser = () => {
		const u = `zz-bill-${crypto.randomUUID()}`;
		users.push(u);
		return u;
	};

	process.env.DATABASE_URL = dbUrl;
	const { db } = await import("../src/db");
	const { applyEvent } = await import("@repo/shared/billing-apply");
	const { billingBlocked } = await import("@repo/shared/billing");
	const { credits } = await import("@repo/shared/credits");
	const { sql } = await import("drizzle-orm");
	const P = "t";
	const pay = (
		userId: string,
		paymentId: string,
		item: "standard" | "premium" | "pack",
		reason: "new" | "renewal" | "upgrade" | "pack",
		cents: number,
	) =>
		applyEvent(db, P, {
			type: "paid",
			paymentId,
			userId,
			item,
			reason,
			cents,
		});
	const spend = (u: string, n: number) =>
		db.execute(sql`
			update user_credit set monthly = greatest(monthly - ${n}, 0),
				extra = extra - greatest(${n} - monthly, 0) where user_id = ${u}`);

	const cleanup = async () => {
		for (const u of users) {
			await db.execute(sql`delete from billing_payment where user_id = ${u}`);
			await db.execute(
				sql`delete from billing_subscription where user_id = ${u}`,
			);
			await db.execute(sql`delete from credit_ledger where user_id = ${u}`);
			await db.execute(sql`delete from credit_hold where user_id = ${u}`);
			await db.execute(sql`delete from user_credit where user_id = ${u}`);
		}
	};

	return {
		cleanup,
		db,
		applyEvent,
		billingBlocked,
		credits,
		sql,
		dbUrl,
		users,
		newUser,
		P,
		pay,
		spend,
	};
}
