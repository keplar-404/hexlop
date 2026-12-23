"use client";

import { LogOutIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type User, UserAvatar } from "@/components/user-avatar";

import { Row, Rows, SectionHead } from "./layout";
import { OtherDevices } from "./other-devices";

export function AccountSettings({
	user,
	onLogOut,
}: {
	user: User;
	onLogOut: () => void;
}) {
	return (
		<>
			<SectionHead title="Account">Who you're signed in as.</SectionHead>
			<div className="mb-4 flex items-center gap-4 rounded-xl border bg-gradient-to-br from-primary/10 via-card to-card p-4">
				<UserAvatar
					user={user}
					className="size-14"
					fallbackClassName="text-base"
				/>
				<div className="min-w-0">
					<p className="truncate font-medium">{user.name}</p>
					<p className="truncate text-sm text-muted-foreground">{user.email}</p>
				</div>
			</div>
			<Rows>
				<Row label="Full name">
					<span className="text-sm text-muted-foreground">{user.name}</span>
				</Row>
				<Row label="Email" hint="The address you sign in with">
					<span className="text-sm text-muted-foreground">{user.email}</span>
				</Row>
				<Row
					label="Log out"
					hint="Also clears this browser's copy of your chats"
				>
					<Button variant="outline" size="sm" onClick={onLogOut}>
						<LogOutIcon />
						Log out
					</Button>
				</Row>
				<OtherDevices />
			</Rows>
		</>
	);
}
