"use client";

import { useState } from "react";
import { toast } from "sonner";
import { SectionHead } from "@/components/settings/layout";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { AddFiles } from "./add-files";
import { useLibrary } from "./data";
import { FileTile } from "./file-tile";
import { uploadAll } from "./upload";

const SHOWN = 200;

// Settings > Upload files: only these files are read, searched and drawn in the graph. A file attached to a
// chat message never comes here.
export function FilesSettings() {
	const { data, failed, refresh } = useLibrary();
	const [search, setSearch] = useState("");
	const [progress, setProgress] = useState<string>();
	const [over, setOver] = useState(false);

	async function add(files: File[]) {
		if (!files.length || progress) return;
		setProgress("Opening…");
		const problems = await uploadAll(files, (done, all) => {
			setProgress(`Uploading ${done} of ${all}`);
			void refresh();
		});
		setProgress(undefined);
		void refresh();
		if (problems.length)
			toast.error(`${problems.length} not added`, {
				description: problems.slice(0, 5).join("\n"),
				duration: 15_000,
				className: "whitespace-pre-line",
			});
	}

	const q = search.trim().toLowerCase();
	const files = data?.files.filter((f) => f.name.toLowerCase().includes(q));
	return (
		<section
			aria-label="Upload files"
			className={cn(
				"-m-2 flex min-h-full flex-col gap-4 rounded-lg p-2 transition-colors",
				over && "bg-primary/5 ring-1 ring-primary/40",
			)}
			onDragOver={(e) => {
				e.preventDefault();
				setOver(true);
			}}
			onDragLeave={() => setOver(false)}
			onDrop={(e) => {
				e.preventDefault();
				setOver(false);
				void add([...e.dataTransfer.files]);
			}}
		>
			<SectionHead
				title="Upload files"
				action={
					<AddFiles
						progress={progress}
						disabled={data?.ready === false}
						onFiles={add}
					/>
				}
			>
				Your agents read these files, answer from them and show the page. Up to
				100 at a time. A file you attach in a chat stays in that chat.
			</SectionHead>
			{data?.ready === false && (
				<p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
					Reading files is not set up yet, so files can't be added.
				</p>
			)}
			{!!data?.files.length && (
				<Input
					type="search"
					aria-label="Search files by name"
					placeholder="Search files by name"
					value={search}
					onChange={(e) => setSearch(e.target.value)}
				/>
			)}
			{!data && !failed && <Skeleton className="h-40" />}
			{failed && !data && (
				<p className="text-sm text-muted-foreground">
					Could not load your files. Reload the page.
				</p>
			)}
			{data && !data.files.length && (
				<Empty className="border border-dashed">
					<EmptyHeader>
						<EmptyTitle>Drop your files here</EmptyTitle>
						<EmptyDescription>
							PDFs, scans, photos, Word, PowerPoint, Excel, emails, or a zip of
							them. Up to 100 at a time.
						</EmptyDescription>
					</EmptyHeader>
				</Empty>
			)}
			<ul className="grid gap-3 @md:grid-cols-2 @2xl:grid-cols-3">
				{files?.slice(0, SHOWN).map((f) => (
					<FileTile key={f.id} file={f} onChange={refresh} />
				))}
			</ul>
			{files && files.length > SHOWN && (
				<p className="text-sm text-muted-foreground">
					{files.length - SHOWN} more. Search to find them.
				</p>
			)}
		</section>
	);
}
