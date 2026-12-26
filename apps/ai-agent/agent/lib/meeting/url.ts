// The three services the bot can write in the chat of. Only these hosts, over https.
export const MEETING_URL =
	/^https:\/\/([a-z0-9-]+\.)*(zoom\.us|zoom\.com|meet\.google\.com|teams\.microsoft\.com|teams\.live\.com)\/\S+$/i;
