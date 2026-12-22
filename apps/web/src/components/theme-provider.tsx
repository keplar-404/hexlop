"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

// Color themes: the app is always dark, these change its brand color (globals.css).
export const THEMES = [
	{ id: "ember", label: "Ember", color: "#ea580c" },
	{ id: "ocean", label: "Ocean", color: "#3b82f6" },
	{ id: "forest", label: "Forest", color: "#16a34a" },
	{ id: "violet", label: "Violet", color: "#8b5cf6" },
	{ id: "rose", label: "Rose", color: "#e11d48" },
] as const;

export function ThemeProvider({
	children,
	nonce,
}: {
	children: React.ReactNode;
	// The request's CSP nonce: the theme script runs before the page and must carry it.
	nonce?: string;
}) {
	// shortcut: workaround for pacocoursey/next-themes#385, drop when next-themes fixes it.
	const scriptProps =
		typeof window === "undefined"
			? undefined
			: ({ type: "application/json" } as const);

	return (
		<NextThemesProvider
			attribute="data-theme"
			themes={THEMES.map((t) => t.id)}
			defaultTheme="ember"
			enableSystem={false}
			storageKey="k4.theme"
			disableTransitionOnChange
			scriptProps={scriptProps}
			nonce={nonce}
		>
			{children}
		</NextThemesProvider>
	);
}
