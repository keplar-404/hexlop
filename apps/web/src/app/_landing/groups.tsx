import Image from "next/image";

// Groups: several agents in one chat.
export function Groups() {
	return (
		<>
			{/* 6. AGENT GROUPS */}
			<section className="section" id="groups">
				<div className="container">
					<div className="groups-split">
						<div>
							<span className="pill-label">AGENT GROUPS</span>
							<h2 className="groups-heading">Build a team for every project</h2>
							<p className="section-sub">
								Create a group, name it and pick up to 10 agents. Your Admin
								agent hosts every group.
							</p>
							<ul className="groups-points">
								<li>
									<strong>@mention one agent</strong> and it answers right in
									the group.
								</li>
								<li>
									<strong>@everyone</strong>, or several names, and the Admin
									shares out the work.
								</li>
								<li>
									<strong>You always know who answered</strong>: each reply
									shows the agent's name and avatar.
								</li>
								<li>
									<strong>Groups run routines</strong> too, acting as the whole
									team.
								</li>
							</ul>
						</div>
						<div className="groups-shots reveal-up">
							<Image
								className="groups-chat"
								src="/landing/group-chat.webp"
								alt="A group chat in Hexlop, with groups and agents in the sidebar"
								width={2880}
								height={1720}
								unoptimized
								sizes="(min-width: 1024px) 620px, 100vw"
							/>
							<Image
								className="groups-new"
								src="/landing/group-new.webp"
								alt="The New group dialog: a name and the agents to add"
								width={1984}
								height={2002}
								unoptimized
								sizes="280px"
							/>
						</div>
					</div>
				</div>
			</section>
		</>
	);
}
