import { neon } from "@neondatabase/serverless";
const s = neon(process.env.DATABASE_URL!);
console.log("credit", JSON.stringify(await s`select plan, monthly, granted, extra, held from user_credit`));
console.log("ledger", JSON.stringify(await s`select reason, delta, note, created_at from credit_ledger order by created_at desc limit 4`));
console.log("holds", JSON.stringify(await s`select owner, amount from credit_hold`));
