import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
	return (
		// Orange light curtain rising from the floor, a faint grid, and film grain (CSS only).
		<div
			className="flex min-h-svh flex-col items-center justify-center bg-[#0a0a0a] p-6 md:p-10"
			style={{
				backgroundImage: [
					"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.09'/%3E%3C/svg%3E\")",
					"repeating-linear-gradient(90deg, transparent 0 22px, rgb(234 88 12 / .07) 22px 26px, transparent 26px 61px, rgb(251 146 60 / .05) 61px 64px)",
					"radial-gradient(70% 55% at 50% 110%, rgb(234 88 12 / .55), rgb(234 88 12 / .12) 55%, transparent 75%)",
					"linear-gradient(rgb(255 255 255 / .03) 1px, transparent 1px)",
					"linear-gradient(90deg, rgb(255 255 255 / .03) 1px, transparent 1px)",
				].join(","),
				backgroundSize: "160px, auto, auto, 64px 64px, 64px 64px",
			}}
		>
			<div className="w-full max-w-sm md:max-w-4xl">
				<LoginForm />
			</div>
		</div>
	);
}
