import { useEffect, useState } from "react";
import { api, CHAT_ATTENTION, CHAT_STATUS, CHATS_CHANGED } from "@/lib/api";
import { setChatAvatars } from "@/lib/avatar";
import { getCachedList, putCachedList } from "@/lib/chat-cache";

export type Chat = {
	id: string;
	title: string;
	admin?: boolean;
	avatar?: string | null;
	updatedAt?: string;
	blurb?: string | null;
	attention?: number;
	status?: string | null;
};

// The sidebar's agents: the cached list first, then the server's; kept live by chat events.
export function useChatList() {
	const [chats, setChats] = useState<Chat[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let fresh = false;
		void getCachedList().then((list) => {
			if (list && !fresh) {
				setChats(list);
				setLoading(false);
			}
		});
		const load = async () => {
			const res = await api.api.chats.$get().catch(() => undefined);
			if (res?.ok) {
				fresh = true;
				setChats((await res.json()).chats);
			}
			setLoading(false);
		};
		void load();
		const changed = (e: Event) => {
			const created = (e as CustomEvent<Chat | undefined>).detail;
			if (!created) return void load();
			setChats((c) => [created, ...c.filter((x) => x.id !== created.id)]);
		};
		const attention = (e: Event) => {
			const { id, n } = (e as CustomEvent<{ id: string; n: number }>).detail;
			setChats((c) => c.map((x) => (x.id === id ? { ...x, attention: n } : x)));
		};
		const status = (e: Event) => {
			const d = (
				e as CustomEvent<{ id: string; status: string; updatedAt: string }>
			).detail;
			setChats((c) =>
				c.map((x) =>
					x.id === d.id
						? { ...x, status: d.status, updatedAt: d.updatedAt }
						: x,
				),
			);
		};
		// Work started in Slack, Telegram or a meeting. No polling: it would keep the database awake.
		const back = () => void (document.hidden || load());
		document.addEventListener("visibilitychange", back);
		window.addEventListener(CHATS_CHANGED, changed);
		window.addEventListener(CHAT_ATTENTION, attention);
		window.addEventListener(CHAT_STATUS, status);
		return () => {
			document.removeEventListener("visibilitychange", back);
			window.removeEventListener(CHATS_CHANGED, changed);
			window.removeEventListener(CHAT_ATTENTION, attention);
			window.removeEventListener(CHAT_STATUS, status);
		};
	}, []);

	useEffect(() => {
		setChatAvatars(chats);
		if (!loading)
			void putCachedList(
				chats.map(
					({
						id,
						title,
						admin,
						avatar,
						updatedAt,
						blurb,
						attention,
						status,
					}) => ({
						id,
						title,
						admin,
						avatar,
						updatedAt,
						blurb,
						attention,
						status,
					}),
				),
			);
	}, [chats, loading]);
	return { chats, setChats, loading };
}
