"use client";

import { findModel, type ModelOption } from "@repo/shared/models";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export type Field = {
	name: string;
	label: string;
	type: "secret" | "json" | "text" | "list" | "number";
	optional?: true;
	placeholder?: string;
};
export type Provider = {
	id: string;
	name: string;
	kind: "key" | "template" | "bedrock" | "vertex" | "azure" | "custom";
	doc: string | null;
	models: number;
	fields: Field[];
	// Secrets never come back from the API.
	saved: {
		hint: string;
		config: Record<string, string | number | string[]>;
	} | null;
};
type OwnMedia = { id: string; name: string; provider: string };
type State = {
	providers: Provider[];
	models: ModelOption[];
	media: {
		image: OwnMedia[];
		liveImage: string | null;
		video: OwnMedia[];
		fal: boolean;
	};
};
const EMPTY: State = {
	providers: [],
	models: [],
	media: { image: [], liveImage: null, video: [], fal: false },
};

const EVENT = "hexlop:providers-changed";
let loaded: Promise<State> | undefined;
export const getProviders = () => {
	loaded ??= api.api.me.providers
		.$get()
		.then(async (r) =>
			r.ok ? { ...EMPTY, ...((await r.json()) as State) } : EMPTY,
		)
		.catch(() => EMPTY);
	return loaded;
};
export const changeProviders = () => {
	loaded = undefined;
	window.dispatchEvent(new Event(EVENT));
};

export function useOwnModels() {
	const [models, setModels] = useState<ModelOption[]>([]);
	useEffect(() => {
		const load = () => void getProviders().then((s) => setModels(s.models));
		load();
		window.addEventListener(EVENT, load);
		return () => window.removeEventListener(EVENT, load);
	}, []);
	return models;
}

// Image and video models of the user's own keys, and whether we offer fal.ai's, for the media pickers.
export function useOwnMedia() {
	const [media, setMedia] = useState(EMPTY.media);
	useEffect(() => {
		const load = () => void getProviders().then((s) => setMedia(s.media));
		load();
		window.addEventListener(EVENT, load);
		return () => window.removeEventListener(EVENT, load);
	}, []);
	return media;
}

export const modelIn = (own: ModelOption[], id: string) =>
	own.find((m) => m.id === id) ?? findModel(id);
