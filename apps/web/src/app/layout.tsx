import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import { Agentation } from "agentation";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { NonceProvider } from "@/lib/nonce";
import { cn } from "@/lib/utils";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = JetBrains_Mono({
	subsets: ["latin"],
	variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
	title: "Hexlop",
	description: "Hexlop, an AI assistant with its own computer.",
};

// Reading the request makes every page render per request, so Next.js can stamp this request's
// CSP nonce on its scripts (src/proxy.ts). Static pages would carry no nonce and be blocked.
export default async function RootLayout({ children }: LayoutProps<"/">) {
	const nonce = (await headers()).get("x-nonce") ?? undefined;
	return (
		<html
			suppressHydrationWarning
			lang="en"
			className={cn(
				"dark h-full", // dark only; the color theme is data-theme
				"antialiased",
				"font-sans",
				inter.variable,
				mono.variable,
			)}
		>
			<body className="min-h-full flex flex-col" suppressHydrationWarning>
				<NonceProvider value={nonce}>
					<ThemeProvider nonce={nonce}>
						{children}
						<Toaster />
						{process.env.NODE_ENV === "development" && <Agentation />}
					</ThemeProvider>
				</NonceProvider>
			</body>
		</html>
	);
}
