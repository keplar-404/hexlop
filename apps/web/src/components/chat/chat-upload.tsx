"use client";
import { ALLOWED_FILE_TYPES, MAX_FILE_BYTES } from "@repo/shared/files";
import { PaperclipIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { useKept } from "@/components/chat/use-kept";
import {
	Attachment,
	AttachmentAction,
	AttachmentActions,
	AttachmentContent,
	AttachmentDescription,
	AttachmentMedia,
	AttachmentTitle,
} from "@/components/ui/attachment";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { api, errorOf } from "@/lib/api";

export type Upload = {
	name: string;
	type?: string;
	key?: string;
	read?: string;
	state: "uploading" | "done" | "error";
};

// One file at a time: uploaded to the chat's storage before the message is sent.
export function useUpload(chatIdRef: React.RefObject<string | undefined>) {
	const [upload, setUpload] = useKept<Upload | undefined>(
		`upload:${chatIdRef.current}`,
		undefined,
	);
	async function attach(file: File) {
		const chatId = chatIdRef.current;
		if (!chatId) return;
		if (file.size > MAX_FILE_BYTES) {
			toast.error(`Files can be up to ${MAX_FILE_BYTES / 1024 ** 2} MB.`);
			return;
		}
		// A type the storage doesn't know (a script, an archive) goes up as plain bytes.
		const type = ALLOWED_FILE_TYPES.has(file.type)
			? file.type
			: "application/octet-stream";
		setUpload({ name: file.name, state: "uploading" });
		try {
			const res = await api.api.files.upload.$post({
				json: { chatId, name: file.name, type, size: file.size },
			});
			// Why it was refused (a program, or today's allowance is used up).
			if (!res.ok) {
				toast.error(await errorOf(res, "Upload failed"));
				throw new Error(String(res.status));
			}
			const { key, name, put, read } = await res.json();
			const sent = await fetch(put, {
				method: "PUT",
				headers: { "content-type": type },
				body: file,
			});
			if (!sent.ok) throw new Error(String(sent.status));
			setUpload({ name, type, key, read, state: "done" });
		} catch {
			setUpload({ name: file.name, state: "error" });
		}
	}
	return { upload, setUpload, attach };
}

// The picked file above the prompt: an image opens bigger, x removes it.
export function UploadChip({
	upload,
	onRemove,
}: {
	upload: Upload;
	onRemove: () => void;
}) {
	return (
		<Attachment
			size="xs"
			state={upload.state}
			className="max-w-56 animate-[pop-in_200ms_cubic-bezier(0.23,1,0.32,1)_both]"
		>
			{upload.read && upload.type?.startsWith("image/") ? (
				<AttachmentMedia variant="image">
					<Dialog>
						<DialogTrigger
							aria-label={`Preview ${upload.name}`}
							className="size-full cursor-zoom-in"
						>
							{/* biome-ignore lint/performance/noImgElement: a local blob: preview, next/image can't optimize it */}
							<img
								src={upload.read}
								alt=""
								className="size-full object-cover"
							/>
						</DialogTrigger>
						<DialogContent
							showCloseButton={false}
							className="w-auto max-w-[90vw] bg-transparent p-0 ring-0 sm:max-w-[90vw]"
						>
							{/* biome-ignore lint/performance/noImgElement: a local blob: preview, next/image can't optimize it */}
							<img
								src={upload.read}
								alt={upload.name}
								className="max-h-[90vh] max-w-[90vw] rounded-xl object-contain"
							/>
						</DialogContent>
					</Dialog>
				</AttachmentMedia>
			) : (
				<AttachmentMedia>
					<PaperclipIcon />
				</AttachmentMedia>
			)}
			<AttachmentContent>
				<AttachmentTitle>{upload.name}</AttachmentTitle>
				{upload.state === "error" && (
					<AttachmentDescription>Upload failed</AttachmentDescription>
				)}
			</AttachmentContent>
			<AttachmentActions>
				<AttachmentAction aria-label="Remove file" onClick={onRemove}>
					<XIcon />
				</AttachmentAction>
			</AttachmentActions>
		</Attachment>
	);
}
