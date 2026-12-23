import { HOME } from "@repo/shared/paths";
import type { Metadata } from "next";
import { getSession } from "@/lib/session";
import "./landing.css";
import { Agents } from "./_landing/agents";
import { Computer } from "./_landing/computer";
import { Control } from "./_landing/control";
import { Faq } from "./_landing/faq";
import { Features } from "./_landing/features";
import { FinalCta } from "./_landing/final-cta";
import { Groups } from "./_landing/groups";
import { Hero } from "./_landing/hero";
import { HowItWorks } from "./_landing/how-it-works";
import { Logos } from "./_landing/logos";
import { Power } from "./_landing/power";
import { Pricing } from "./_landing/pricing";
import { Routines } from "./_landing/routines";
import { LandingEffects } from "./landing-effects";
import { LandingFooter } from "./landing-footer";
import { LandingNav } from "./landing-nav";

export const metadata: Metadata = {
	title: "Hexlop — Hire a team of AI agents that never logs off",
	description:
		"Named AI agents with their own memory and their own cloud computer. They use your apps, run on a schedule, and wait for your OK.",
};

export default async function Home() {
	const signedIn = !!(await getSession());
	const start = signedIn ? HOME : "/login";
	return (
		<div className="landing">
			<LandingNav signedIn={signedIn} />

			<main>
				<Hero start={start} />
				<Logos />
				<Agents />
				<Routines />
				<Groups />
				<Computer />
				<Power />
				<Control />
				<HowItWorks />
				<Features />
				<Pricing start={start} />
				<Faq />
				<FinalCta start={start} />
			</main>

			<LandingFooter signedIn={signedIn} />
			<LandingEffects />
		</div>
	);
}
