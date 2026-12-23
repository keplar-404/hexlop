import { billComputer } from "./computer-billing";
import { sandboxOf } from "./computer-state";
import type { Db } from "./db";

export async function pauseComputer(db: Db, userId: string) {
	const sandboxId = await sandboxOf(db, userId);
	if (!sandboxId) return false;
	const { Sandbox, ServiceBusyError } = await import("e2b");
	// E2B can refuse a pause briefly with 503: retry.
	for (let attempt = 1; ; attempt++) {
		try {
			await Sandbox.pause(sandboxId);
			// E2B records the run's length a moment after the pause.
			setTimeout(
				() =>
					void billComputer(db, userId).catch((e) =>
						console.error("computer billing failed", e),
					),
				5000,
			);
			return true;
		} catch (error) {
			if (!(error instanceof ServiceBusyError) || attempt === 3) throw error;
			await new Promise((r) => setTimeout(r, 1000 * attempt));
		}
	}
}
