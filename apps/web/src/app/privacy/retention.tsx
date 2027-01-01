import { STEP_DAYS } from "@repo/shared/chat-steps";
import { UPLOAD_DAYS } from "@repo/shared/upload-age";

// How long each kind of data stays; the numbers come from the code that deletes it.
export const Retention = () => (
	<ul>
		<li>Your content stays until you delete it, except what is listed here.</li>
		<li>
			Files you attach to a chat are deleted after about {UPLOAD_DAYS} days.
			Files an agent makes for you stay until you delete them or the chat.
		</li>
		<li>
			Deleting a chat deletes its messages, files and routines. Clearing an
			agent wipes its history, files and routine runs. Both delete our copy of
			its Slack chats too; copies in Slack or Telegram stay there.
		</li>
		<li>
			The steps behind a reply (the agent's thinking and tool use) are deleted
			after about {STEP_DAYS} days.
		</li>
		<li>
			A meeting's transcript is deleted after about 30 days, or soon after you
			delete the agent; its recording after 7 days. Notes and files the agent
			put in your chat stay with that chat.
		</li>
		<li>
			When you ask us to delete your account, we remove your data within 30
			days, except records the law makes us keep, such as purchases. Backups can
			hold deleted data for a short time until they expire.
		</li>
	</ul>
);
