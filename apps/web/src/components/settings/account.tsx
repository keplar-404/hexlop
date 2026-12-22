"use client";

import { cn } from "cn";
import { LogOutIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

import { Row, Rows, SectionHead } from "./layout";

type User = { name: string; email: string; image?: string | null };

export function AccountSettings({
	user,
	onLogOut,
}: {
	user: User;
	onLogOut: () => void;
}) {
	const initials = user.name
		.split(" ")
		.map((w) => w[0])
		.join("")
		.slice(0, 2)
		.toUpperCase();
	return (
		<>
			<SectionHead title="Account">Who you're signed in as.</SectionHead>
			<div className="mb-4 flex items-center gap-4 rounded-xl border bg-gradient-to-br from-primary/10 via-card to-card p-4">
				<Avatar className="size-14">
					<AvatarImage
						src={user.image ?? undefined}
						alt={user.name}
						// Google profile photos refuse requests that send a referrer.
						referrerPolicy="no-referrer"
					/>
					<AvatarFallback className="text-base">{initials}</AvatarFallback>
				</Avatar>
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
			</Rows>
		</>
	);
}

const THEMES = [
	{ id: "light", label: "Light", icon: SunIcon },
	{ id: "dark", label: "Dark", icon: MoonIcon },
	{ id: "system", label: "System", icon: MonitorIcon },
] as const;

export function AppearanceSettings() {
	const { theme = "system", setTheme } = useTheme();
	return (
		<>
			<SectionHead title="Appearance">
				How the app looks on this device.
			</SectionHead>
			<Rows>
				<div className="flex flex-col gap-3 px-4 py-4">
					<span className="text-sm font-medium">Theme</span>
					<div
						role="radiogroup"
						aria-label="Theme"
						className="grid grid-cols-3 gap-3"
					>
						{THEMES.map((t) => (
							// biome-ignore lint/a11y/useSemanticElements: a card-sized radio, not a bare input
							<button
								key={t.id}
								type="button"
								role="radio"
								aria-checked={theme === t.id}
								onClick={() => setTheme(t.id)}
								className={cn(
									"flex flex-col gap-2 rounded-lg border p-2 text-left transition-colors hover:bg-accent/50",
									theme === t.id && "border-primary ring-2 ring-primary/30",
								)}
							>
								<span
									aria-hidden
									className={cn(
										"flex h-16 overflow-hidden rounded-md border",
										t.id === "light" && "bg-white",
										t.id === "dark" && "bg-neutral-900",
										t.id === "system" &&
											"bg-[linear-gradient(135deg,white_50%,var(--color-neutral-900)_50%)]",
									)}
								>
									<span
										className={cn(
											"w-1/4 border-r",
											t.id === "dark"
												? "border-white/10 bg-neutral-800"
												: "border-black/5 bg-neutral-100",
										)}
									/>
									<span className="flex flex-1 flex-col justify-end gap-1 p-1.5">
										<span className="h-1.5 w-2/3 rounded-full bg-primary/70" />
										<span
											className={cn(
												"h-1.5 w-1/2 rounded-full",
												t.id === "dark" ? "bg-white/20" : "bg-black/10",
											)}
										/>
									</span>
								</span>
								<span className="flex items-center gap-1.5 text-sm [&_svg]:size-3.5">
									<t.icon />
									{t.label}
								</span>
							</button>
						))}
					</div>
				</div>
			</Rows>
		</>
	);
}
