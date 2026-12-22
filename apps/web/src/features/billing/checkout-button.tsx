"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { refresh } from "./billing-data";

// A button that goes to the provider's checkout. While it does: a spinner, disabled, until the page
// is gone. Back from the checkout (the browser may restore this page as it was): fresh billing, no spinner.
export function CheckoutButton({
	go,
	label,
	variant,
	disabled,
}: {
	/** True when the page is on its way to the checkout. */
	go: () => Promise<boolean>;
	label: string;
	variant: "secondary" | "outline";
	disabled?: boolean;
}) {
	const [busy, setBusy] = useState(false);
	const going = useRef(false); // a double click fires before `busy` re-renders
	useEffect(() => {
		const back = (e: PageTransitionEvent) => {
			if (!e.persisted) return;
			going.current = false;
			setBusy(false);
			refresh();
		};
		window.addEventListener("pageshow", back);
		return () => window.removeEventListener("pageshow", back);
	}, []);
	async function act() {
		if (going.current) return;
		going.current = true;
		setBusy(true);
		if (await go()) return;
		going.current = false;
		setBusy(false);
	}
	return (
		<Button
			size="sm"
			variant={variant}
			disabled={busy || disabled}
			onClick={() => void act()}
			className="w-full cursor-pointer"
			aria-label={busy ? `${label}: opening the checkout` : undefined}
		>
			{busy ? <LoaderCircleIcon className="animate-spin" /> : label}
		</Button>
	);
}
