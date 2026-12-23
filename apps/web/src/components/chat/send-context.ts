import { createContext } from "react";

// Sends a message in this chat, for the parts deep inside it (ask again, selected text).
// Undefined where nothing can be sent: a routine's run in the side panel.
export const SendMessage = createContext<((text: string) => void) | undefined>(
	undefined,
);
