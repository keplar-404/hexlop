"use client";

import { typeOf } from "@repo/shared/files";
import { FolderIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FileCard } from "@/components/chat/file-card";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@/components/ui/empty";
import { api } from "@/lib/api";
import { useChatId } from "@/lib/chat-ui";

type File = { key: string; name: string; size: number; at: string };

const FRESH_MS = 60_000;

const lists = new Map<string, { files: File[]; at: number }>();

export function Files() {
	const chatId = useChatId();
	const [files, setFiles] = useState<File[]>();
	useEffect(() => {
		if (!chatId) return;
		const hit = lists.get(chatId);
		setFiles(hit?.files);
		if (hit && Date.now() - hit.at < FRESH_MS) return;
		api.api.files.list
			.$get({ query: { chatId } })
			.then((r) => (r.ok ? r.json() : Promise.reject()))
			.then((d) => {
				lists.set(chatId, { files: d.files, at: Date.now() });
				setFiles(d.files);
			})
			.catch(() => toast.error("Could not load files."));
	}, [chatId]);

	async function remove(key: string) {
		const r = await api.api.files.$delete({ query: { key } });
		if (!r.ok) return toast.error("Could not delete the file.");
		const left = files?.filter((x) => x.key !== key) ?? [];
		if (chatId) lists.set(chatId, { files: left, at: Date.now() });
		setFiles(left);
	}

	if (!chatId || files?.length === 0)
		return (
			<Empty className="h-full">
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<FolderIcon />
					</EmptyMedia>
					<EmptyTitle>No files yet</EmptyTitle>
					<EmptyDescription>
						Files you attach and files the agent shares in this chat show here.
					</EmptyDescription>
				</EmptyHeader>
			</Empty>
		);
	return (
		<div className="flex flex-col gap-2">
			{files?.map((f) => (
				<FileCard
					key={f.key}
					file={{ ...f, type: typeOf(f.name) }}
					onDelete={() => void remove(f.key)}
				/>
			))}
		</div>
	);
}
