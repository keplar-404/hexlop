"use client";
// Test payments module (web): a Buy button that adds the credits at once, no money moves.
// Delete this folder and put <Soon /> back in features/credits/plan.tsx to remove it.
import type { Plan } from "@repo/shared/credits";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { refreshUsage } from "@/features/credits/usage";
import { api } from "@/lib/api";

type Item = Plan | "pack";

export function Buy({
	item,
	label,
	quiet,
}: {
	item: Item;
	label: string;
	quiet?: boolean;
}) {
	const [busy, setBusy] = useState(false);
	// A double click fires twice before `busy` re-renders: the ref stops the second one at once.
	const going = useRef(false);
	async function buy() {
		if (going.current) return;
		going.current = true;
		setBusy(true);
		const r = await api.api.me["test-payments"]
			.$post({ json: { item } })
			.catch(() => undefined);
		going.current = false;
		setBusy(false);
		if (!r?.ok)
			return toast.error(
				r?.status === 404
					? "Test payments are off. Set HEXLOP_TEST_PAYMENTS=1 in the root .env."
					: "Could not add the credits.",
			);
		toast.success("Credits added (test payment).");
		refreshUsage();
	}
	return (
		<Button
			size="sm"
			variant={quiet ? "outline" : "secondary"}
			disabled={busy}
			onClick={() => void buy()}
			className="w-full cursor-pointer"
		>
			{busy ? "Adding…" : label}
		</Button>
	);
}
