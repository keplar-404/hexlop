import { Suspense } from "react";
import { ChatNotFoundToast } from "@/components/chat/chat-not-found-toast";

// Nothing in the middle until an agent or group is picked in the sidebar.
export default function ChatPage() {
	return (
		<Suspense>
			<ChatNotFoundToast />
		</Suspense>
	);
}
