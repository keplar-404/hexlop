"use client";

import { cn } from "cn";
import { LogOutIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { THEMES } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { type User, UserAvatar } from "@/components/user-avatar";
import { DEMO_OWNER, demoOn, toggleDemo } from "@/demo";

import { Row, Rows, SectionHead } from "./layout";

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
				{user.email === DEMO_OWNER && (
					<Row
						label="Demo data"
						hint="A made-up workspace, read only. Only you see this switch."
					>
						<Button
							variant="outline"
							size="sm"
							onClick={() => void toggleDemo()}
						>
							{demoOn() ? "Turn off" : "Turn on"}
						</Button>
					</Row>
				)}
				<Row
					label="Log out"
					hint="Also clears this browser's copy of your chats"
				>
					<Button variant="outline" size="sm" onClick={onLogOut}>
						<LogOutIcon />
						Log out
					</Button>
				</Row>
			</Rows>
		</>
	);
}

export function AppearanceSettings() {
	const { theme, setTheme } = useTheme();
	const now = THEMES.some((t) => t.id === theme) ? theme : "ember";
	return (
		<>
			<SectionHead title="Appearance">
				The app is dark. Pick its color on this device.
			</SectionHead>
			<Rows>
				<div className="flex flex-col gap-3 px-4 py-4">
					<span className="text-sm font-medium">Color theme</span>
					<div
						role="radiogroup"
						aria-label="Color theme"
						className="grid grid-cols-5 gap-3"
					>
						{THEMES.map((t) => (
							// biome-ignore lint/a11y/useSemanticElements: a card-sized radio, not a bare input
							<button
								key={t.id}
								type="button"
								role="radio"
								aria-checked={now === t.id}
								onClick={() => setTheme(t.id)}
								className={cn(
									"flex flex-col items-center gap-2 rounded-lg border p-3 text-sm transition-colors hover:bg-accent/50",
									now === t.id && "border-primary ring-2 ring-primary/30",
								)}
							>
								<span
									aria-hidden
									className="size-8 rounded-full"
									style={{ background: t.color }}
								/>
								{t.label}
							</button>
						))}
					</div>
				</div>
			</Rows>
		</>
	);
}
