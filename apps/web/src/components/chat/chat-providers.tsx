"use client";

import {
	MessageScrollerProvider,
	useMessageScroller,
} from "@/components/ui/message-scroller";
import { ChatFace } from "@/lib/avatar";
import { SelectionActions } from "./selection-actions";
import { SendMessage } from "./send-context";

type Send = ((text: string) => void) | undefined;

// What every part of an open chat can reach: whose face it shows, sending a message, the scroller.
export function ChatProviders({
	face,
	send,
	children,
}: {
	face: string | undefined;
	send: Send;
	children: React.ReactNode;
}) {
	return (
		<ChatFace value={face}>
			<MessageScrollerProvider autoScroll>
				<Sending send={send}>{children}</Sending>
			</MessageScrollerProvider>
		</ChatFace>
	);
}

function Sending({
	send,
	children,
}: {
	send: Send;
	children: React.ReactNode;
}) {
	const { scrollToEnd } = useMessageScroller();
	return (
		<SendMessage
			value={
				send &&
				((text) => {
					send(text);
					// Asked from further up: go down to where the answer comes.
					scrollToEnd();
				})
			}
		>
			<SelectionActions />
			{children}
		</SendMessage>
	);
}
