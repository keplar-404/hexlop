import { expect, test } from "bun:test";
import { models } from "@repo/shared/models-list";
import { modelRef } from "@repo/shared/provider-refs";
import { withKept } from "../agent/lib/messenger/content";
import { choicesOf, currentOf } from "../agent/lib/messenger/model-choices";
import { chosen, overview, page } from "../agent/lib/messenger/model-menu";
import { authOf } from "../agent/lib/send-to-chat";
import { senderOf } from "../agent/lib/telegram/sender";

const long = "a-provider/a-model-with-a-name-far-longer-than-telegram-allows-1";
const images = new Map([
	["google/gemini-3.1-flash-image", "Nano Banana 2"],
	["lab/free-one:free", "Free one"],
]);
const link = { model: null, picks: {} };

test("own keys add their models, and a free model never runs on our key", () => {
	const none = choicesOf(link, { saved: [], images });
	expect(none.chat).toHaveLength(models.length);
	expect(none.image.map((m) => m.name)).toEqual(["Nano Banana 2"]);
	const saved = [{ provider: "openrouter", config: { live: [long] } }];
	const own = choicesOf(link, { saved, images });
	expect(own.chat.some((m) => m.id === modelRef("openrouter", long))).toBe(
		true,
	);
	expect(own.image.map((m) => m.id)).toContain(
		modelRef("openrouter", "lab/free-one:free"),
	);
	expect(own.video.length).toBeGreaterThan(none.video.length);
});

test("every button fits Telegram's 64 bytes and leads back to its model", () => {
	const saved = [{ provider: "openrouter", config: { live: [long] } }];
	const { chat } = choicesOf(link, { saved, images });
	const seen: string[] = [];
	for (let at = 0; at * 40 < chat.length; at++) {
		const { buttons } = page("chat", chat, undefined, at);
		expect(buttons.length).toBeLessThanOrEqual(100);
		for (const [b] of buttons) {
			const data = "callback_data" in b ? b.callback_data : "";
			expect(Buffer.byteLength(data)).toBeLessThanOrEqual(64);
			const code = /=(.+)$/.exec(data)?.[1];
			if (code) seen.push(chosen(chat, code)?.id ?? "lost");
		}
	}
	expect(seen).toEqual(chat.map((m) => m.id));
	expect(chosen(chat, "made-up")).toBeUndefined();
});

test("thinking offers only the chat model's levels, and isn't shown when it has none", () => {
	for (const m of models) {
		const l = { ...link, model: m.id };
		const choices = choicesOf(l, { saved: [], images: null });
		expect(choices.reasoning.map((c) => c.id)).toEqual(m.efforts);
		const text = JSON.stringify(overview(choices, currentOf(l)).buttons);
		expect(text.includes("Thinking")).toBe(m.efforts.length > 0);
	}
});

test("the picks ride with the message, as the website sends them", () => {
	const picks = { reasoning: "low", video: "google/veo-3.1-lite" };
	const sender = senderOf(
		{ userId: "u", externalId: "7", mode: "ask", model: "m", picks } as never,
		"c",
	);
	expect(authOf(sender).attributes).toMatchObject({ model: "m", ...picks });
});

test("a photo goes only as a note to a text-only model on the user's own key", async () => {
	const photo = { key: "k", name: "a.png", type: "image/png", note: "(a.png)" };
	const model = modelRef("deepseek", "deepseek-v4-pro");
	expect(await withKept("look", [photo], model)).toBe("look\n\n(a.png)");
});
