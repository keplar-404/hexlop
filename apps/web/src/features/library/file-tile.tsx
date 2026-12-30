"use client";

import { filePath } from "@repo/shared/paths";
import { Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { defaultStyles, FileIcon } from "react-file-icon";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorOf } from "@/lib/api";
import { isBusy, isUploading, type LibraryFile } from "./data";

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function stateOf(f: LibraryFile) {
	if (isUploading(f)) return "Uploading";
	if (f.status === "uploading") return "Upload not finished. Add it again.";
	if (f.note && f.status !== "ready") return f.note;
	if (isBusy(f))
		return f.pages && f.pagesDone < f.pages
			? `Reading page ${f.pagesDone} of ${f.pages}`
			: f.pages
				? "Making it searchable"
				: "Opening";
	return [
		count(f.pages, "page"),
		f.gaps.length &&
			`${count(f.gaps.length, "page")} could not be read: ${f.gaps.slice(0, 10).join(", ")}`,
		f.note,
	]
		.filter(Boolean)
		.join(" · ");
}

export function FileTile({
	file: f,
	onChange,
}: {
	file: LibraryFile;
	onChange: () => void;
}) {
	const [password, setPassword] = useState("");
	const [sure, setSure] = useState(false);
	const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
	async function unlock(e: React.FormEvent) {
		e.preventDefault();
		const res = await api.api.library[":id"].unlock
			.$post({ param: { id: f.id }, json: { password } })
			.catch(() => undefined);
		setPassword("");
		if (!res?.ok) toast.error(await errorOf(res, "Could not open it."));
		onChange();
	}
	async function remove() {
		const res = await api.api.library[":id"]
			.$delete({ param: { id: f.id } })
			.catch(() => undefined);
		if (!res?.ok) toast.error("Could not delete the file.");
		onChange();
	}
	return (
		<li className="group/tile relative flex min-w-0 flex-col gap-3 rounded-lg bg-card p-3 ring-1 ring-border">
			<span className="w-9">
				<FileIcon
					extension={ext}
					{...defaultStyles[ext as keyof typeof defaultStyles]}
				/>
			</span>
			<div className="min-w-0">
				{f.status === "ready" ? (
					<Link
						href={filePath(f.id)}
						target="_blank"
						title={f.name}
						className="block truncate font-medium hover:underline"
					>
						{f.name}
					</Link>
				) : (
					<span className="block truncate font-medium">{f.name}</span>
				)}
				<span
					className="line-clamp-2 text-xs text-muted-foreground tabular-nums"
					title={stateOf(f)}
				>
					{stateOf(f)}
				</span>
				{isBusy(f) && f.pages > 0 && (
					<progress
						aria-label={`Reading ${f.name}`}
						className="mt-1 block h-1 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
						value={f.pagesDone}
						max={f.pages}
					/>
				)}
			</div>
			{f.status === "locked" && (
				<form onSubmit={unlock} className="flex gap-2">
					<Input
						type="password"
						required
						autoComplete="off"
						aria-label={`Password of ${f.name}`}
						placeholder="Password"
						className="h-8 min-w-0 flex-1"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
					/>
					<Button size="sm" type="submit">
						Open
					</Button>
				</form>
			)}
			{sure ? (
				<Button
					size="sm"
					variant="destructive"
					className="absolute top-2 right-2"
					autoFocus
					onBlur={() => setSure(false)}
					onClick={remove}
				>
					Delete
				</Button>
			) : (
				<Button
					size="icon-sm"
					variant="ghost"
					className="absolute top-2 right-2 text-muted-foreground hover:text-destructive"
					aria-label={`Delete ${f.name}`}
					onClick={() => setSure(true)}
				>
					<Trash2Icon />
				</Button>
			)}
		</li>
	);
}
