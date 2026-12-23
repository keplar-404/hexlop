"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { Row } from "./layout";

// For a stolen or forgotten login: ends every session but this one. An access token already handed
// out still works until it expires (minutes).
export function OtherDevices() {
	const [busy, setBusy] = useState(false);
	const end = async () => {
		setBusy(true);
		const r = await authClient.revokeOtherSessions().catch(() => undefined);
		setBusy(false);
		if (r?.data?.status) toast.success("Logged out everywhere else.");
		else toast.error("Couldn't log out the other devices. Try again.");
	};
	return (
		<Row
			label="Log out other devices"
			hint="Use this if you think someone else is in your account. You stay signed in here."
		>
			<Button variant="outline" size="sm" disabled={busy} onClick={end}>
				Log out others
			</Button>
		</Row>
	);
}
