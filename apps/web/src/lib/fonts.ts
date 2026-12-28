import { Inter, JetBrains_Mono } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = JetBrains_Mono({
	subsets: ["latin"],
	variable: "--font-jetbrains-mono",
});

// For <html>: the root layout and the crash page that replaces it.
export const fonts = `font-sans ${inter.variable} ${mono.variable}`;
