import { FILE_TOOLS } from "@repo/shared/files";
import type { EveMessage } from "eve/react";
import type { Replay } from "@/components/chat/replay-data";
import { RUNNING } from "./message-time";

type Made = { key?: unknown; name?: unknown; size?: unknown; type?: unknown };

// "16:9", or undefined for anything else.
const ratio = (a: unknown) =>
	typeof a === "string" && /^\d+:\d+$/.test(a) ? a : undefined;

// What the loader of a `song` call says is being made; a song when not listed.
const WHAT: Record<string, string> = {
	instrumental: "instrumental",
	soundtrack: "soundtrack",
	add_track: "track",
	split: "separate tracks",
	read_lyrics: "lyrics",
	describe: "description",
	sheet_music: "sheet music",
	lyrics_video: "lyrics video",
};

// A turn's files, media still being made, and replays: from its tool parts.
export function turnMedia(parts: EveMessage["parts"]) {
	const files = parts.flatMap((p) => {
		if (p.type !== "tool" || !FILE_TOOLS.includes(p.name)) return [];
		// One file, or a list of them (the file tools).
		const out = p.output as (Made & { files?: unknown }) | undefined;
		const list = Array.isArray(out?.files) ? (out.files as Made[]) : [out];
		return list.flatMap((f) =>
			typeof f?.key === "string" &&
			typeof f.name === "string" &&
			typeof f.size === "number"
				? [
						{
							key: f.key,
							name: f.name,
							size: f.size,
							type: typeof f.type === "string" ? f.type : undefined,
						},
					]
				: [],
		);
	});
	const isImage = (f: { type?: string }) =>
		/^image\/(?!hei)/.test(f.type ?? "");
	const images = files.filter(isImage);
	const isVideo = (f: { type?: string }) => !!f.type?.startsWith("video/");
	const isAudio = (f: { type?: string }) => !!f.type?.startsWith("audio/");
	const videos = files.filter(isVideo);
	const audios = files.filter(isAudio);
	const others = files.filter((f) => !isImage(f) && !isVideo(f) && !isAudio(f));
	// The media tool's `aspect` ("16:9") shapes the loader and the card before the image loads.
	const shapes = new Map<string, string>();
	const making: { id: string; aspect?: string }[] = [];
	const filming: { id: string; aspect?: string }[] = [];
	const sounding: { id: string; what: string }[] = [];
	for (const p of parts) {
		if (p.type !== "tool") continue;
		if (p.name === "video") {
			const aspect = ratio(
				(p.input as { aspectRatio?: unknown } | undefined)?.aspectRatio,
			);
			const key = (p.output as { key?: unknown } | undefined)?.key;
			if (RUNNING.has(p.state)) filming.push({ id: p.callId, aspect });
			else if (typeof key === "string" && aspect) shapes.set(key, aspect);
			continue;
		}
		if (p.name === "song") {
			if (RUNNING.has(p.state))
				sounding.push({
					id: p.callId,
					what:
						WHAT[String((p.input as { action?: unknown })?.action)] ?? "song",
				});
			continue;
		}
		if (p.name !== "media") continue;
		const input = p.input as { kind?: unknown; aspect?: unknown } | undefined;
		if (input?.kind === "music" || input?.kind === "speech") {
			if (RUNNING.has(p.state))
				sounding.push({
					id: p.callId,
					what: input.kind === "music" ? "song" : "speech",
				});
			continue;
		}
		if (input?.kind !== "image" && input?.kind !== "edit") continue;
		const aspect = ratio(input.aspect);
		const key = (p.output as { key?: unknown } | undefined)?.key;
		if (RUNNING.has(p.state)) making.push({ id: p.callId, aspect });
		else if (typeof key === "string" && aspect) shapes.set(key, aspect);
	}
	const replays = parts.flatMap((p) => {
		const r = (
			p.type === "tool" && p.name === "visual_replay" ? p.output : undefined
		) as Partial<Replay> | undefined;
		return typeof r?.key === "string" && typeof r.name === "string"
			? [
					{
						key: r.key,
						name: r.name,
						title: typeof r.title === "string" ? r.title : undefined,
					},
				]
			: [];
	});
	return {
		images,
		videos,
		audios,
		others,
		shapes,
		making,
		filming,
		sounding,
		replays,
	};
}
