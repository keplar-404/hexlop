import type { Metadata } from "next";
import credits from "../../../../../skill-library/credits.json";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "Skill credits" };

// The licences of the skills ask for their authors' names. The list is written with the skills.
export default function SkillCreditsPage() {
	return (
		<LegalPage
			title="Skill credits"
			intro="Hexlop's agents work with skills written by these people and teams. Thank you. We changed them to work with Hexlop; the authors don't endorse Hexlop."
		>
			<ul>
				{credits.map((c) => (
					<li key={c.source}>
						<strong>{c.author}</strong>:{" "}
						<a href={c.source}>{c.source.replace("https://github.com/", "")}</a>{" "}
						({c.licence}, {c.skills.length}{" "}
						{c.skills.length === 1 ? "skill" : "skills"})
					</li>
				))}
			</ul>
		</LegalPage>
	);
}
