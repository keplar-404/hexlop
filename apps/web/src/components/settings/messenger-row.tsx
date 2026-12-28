"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, errorOf } from "@/lib/api";
import { Row } from "./layout";

export type Messenger = { available: boolean; name: string | null };

// One messenger: its account when connected, else the button that connects it.
export function MessengerRow({
	provider,
	label,
	state,
	hint,
	onChange,
	children,
}: {
	provider: "telegram" | "slack";
	label: string;
	state: Messenger;
	hint: string;
	onChange: () => void;
	children: (disabled: boolean) => React.ReactNode;
}) {
	const [busy, setBusy] = useState(false);

	async function disconnect() {
		setBusy(true);
		const res = await api.api.me.messengers[":provider"]
			.$delete({ param: { provider } })
			.catch(() => undefined);
		setBusy(false);
		if (!res?.ok)
			return toast.error(await errorOf(res, "Couldn't disconnect."));
		onChange();
	}

	return (
		<Row
			label={label}
			hint={
				!state.available
					? "Not set up on this server yet."
					: state.name
						? `Connected as ${state.name}`
						: hint
			}
		>
			{state.name ? (
				<Button
					variant="destructive"
					size="sm"
					disabled={busy}
					onClick={() => void disconnect()}
				>
					Disconnect
				</Button>
			) : (
				<div className="flex flex-wrap gap-2">{children(!state.available)}</div>
			)}
		</Row>
	);
}
