// What we collect and the reason for each: one list, so nothing is collected without a stated reason.
const COLLECTED: [string, string, string][] = [
	[
		"Account details",
		"your name, email address and picture from the Google account you sign in with. We never see your Google password.",
		"to sign you in, show your account and write to you about it.",
	],
	[
		"Your content",
		"your messages, your agents' replies, their names, instructions and memory, files, skills and routines.",
		"to run your agents and show your history when you come back.",
	],
	[
		"Your business",
		"the page about your business, and the records your agents keep for it (such as customers, leads and posts). These can hold other people's names and contact details: make sure you may keep them.",
		"so every agent works from the same facts and nothing is done twice.",
	],
	[
		"Uploaded files",
		"the files you upload in Settings, the text read from them, and the names and links found in them.",
		"to answer from your files, show you the page, and draw the graph.",
	],
	[
		"Voice typing",
		"your recording, sent to be turned into text. We keep the text you send, not the recording.",
		"to type what you said.",
	],
	[
		"Calls with your agents",
		"your voice, sent to a model that answers aloud and turned into text. We keep the text in that chat, not the sound.",
		"to talk with you and remember what was said.",
	],
	[
		"Data from apps you connect",
		"what your agents read or change in those apps while they work for you. It becomes part of that chat.",
		"to do the task you gave them.",
	],
	[
		"Telegram and Slack",
		"if you link them: your account's id and name there, and the messages, files and voice notes you send our bot.",
		"to answer you there. Voice notes are turned into text and not kept.",
	],
	[
		"Meetings",
		"if you send an agent to one: what is said and written there, with the speakers' names, and a recording. The agent tells everyone that it records; make sure you are allowed to record them.",
		"to answer in the meeting and give you notes.",
	],
	[
		"Calls on the cloud computer",
		"if your agent talks in a call there: what is said, turned into text that becomes part of the chat. The sound itself is not stored.",
		"to answer in the call and do the work you asked for.",
	],
	[
		"Cloud computer",
		"the files, browser logins and apps that you or your agents leave on it, and its CPU and memory use.",
		"so your work is still there next time, and to show you its load.",
	],
	[
		"Usage and billing",
		"credits used per model, media and computer time, your plan and your purchases. Card details go to Whop, our payment company; we never see them.",
		"to charge the right amount, show your usage and keep purchase records.",
	],
	[
		"Technical data",
		"request logs (such as IP address and page), counters that limit how often you can call us, and error reports. If a page breaks, the report can include a replay of that visit with all text and pictures hidden.",
		"to fix faults, stop abuse and keep the service secure.",
	],
];

// Every company that handles user data, and what it does with it.
const HELPERS = [
	["Neon", "database and sign-in (Singapore)."],
	["Railway", "servers that run Hexlop (Singapore)."],
	["Cloudflare R2", "file storage."],
	["E2B", "the cloud computers your agents use."],
	[
		"OpenRouter and the model providers behind it",
		"receive the messages, files and voice recordings a model needs to answer. They also read the files you upload in Settings, and your questions about them.",
	],
	[
		"fal.ai and the makers of the models it runs (Mureka, Ideogram, Qwen, Kling, PixVerse)",
		"receive your request, and the song, picture or video you want changed, when you use one of their models. We tell fal.ai to keep no history of it and to delete what it made after a day.",
	],
	[
		"Your own model provider",
		"if you add your own key, your messages go to that provider under your account and its terms.",
	],
	["Composio", "connections to your apps and MCP servers."],
	["Firecrawl", "web search and page reading."],
	[
		"Telegram and Slack",
		"carry your chats with the bot, your agents' approval requests and routine reports, if you link them.",
	],
	[
		"MeetStream",
		"joins and records the meetings you send an agent to, and carries the sound to and from our server.",
	],
	["Google", "sign-in."],
	["Whop", "payments and sales tax."],
	["Sentry", "error reports (Germany)."],
];

export const Collected = () => (
	<ul>
		{COLLECTED.map(([name, what, why]) => (
			<li key={name}>
				<strong>{name}:</strong> {what} <strong>Why:</strong> {why}
			</li>
		))}
	</ul>
);

export const Helpers = () => (
	<ul>
		{HELPERS.map(([name, does]) => (
			<li key={name}>
				<strong>{name}:</strong> {does}
			</li>
		))}
	</ul>
);

// Why the law lets us handle it (EU, UK and similar laws).
export const LegalReasons = () => (
	<ul>
		<li>
			<strong>Our agreement with you:</strong> to run your account, agents,
			computer and payments.
		</li>
		<li>
			<strong>Our legitimate interest:</strong> to keep Hexlop secure, stop
			abuse and fix errors.
		</li>
		<li>
			<strong>The law:</strong> to keep purchase and tax records.
		</li>
		<li>
			<strong>Your consent:</strong> for apps you connect and for using your
			microphone. You can take it back at any time.
		</li>
	</ul>
);
