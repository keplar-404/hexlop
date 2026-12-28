import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { Agentation } from "agentation";
import { Toaster } from "@/components/ui/sonner";
import { fonts } from "@/lib/fonts";
import { NonceProvider } from "@/lib/nonce";

const description =
	"Named AI agents with their own memory and their own cloud computer. They use your apps, run on a schedule, and wait for your OK.";

// openGraph and twitter: the card people see when a link to the site is shared.
export const metadata: Metadata = {
	// Railway sets the domain; shared links need the full address of the picture.
	metadataBase: new URL(
		process.env.RAILWAY_PUBLIC_DOMAIN
			? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
			: "http://localhost:3000",
	),
	title: { default: "Hexlop", template: "%s · Hexlop" },
	description,
	applicationName: "Hexlop",
	icons: { icon: "/icon.png", apple: "/apple-icon.png" },
	openGraph: {
		type: "website",
		siteName: "Hexlop",
		title: "Hexlop",
		description,
		images: [{ url: "/icon.png", width: 512, height: 512, alt: "Hexlop" }],
	},
	twitter: { card: "summary" },
};

// Reading the request makes every page render per request, so Next.js can stamp this request's
// CSP nonce on its scripts (src/proxy.ts). Static pages would carry no nonce and be blocked.
export default async function RootLayout({ children }: LayoutProps<"/">) {
	const nonce = (await headers()).get("x-nonce") ?? undefined;
	return (
		<html
			suppressHydrationWarning
			lang="en"
			className={`dark h-full antialiased ${fonts}`} // dark only
		>
			<body className="min-h-full flex flex-col" suppressHydrationWarning>
				<NonceProvider value={nonce}>
					{children}
					<Toaster />
					{process.env.NODE_ENV === "development" && <Agentation />}
				</NonceProvider>
			</body>
		</html>
	);
}
