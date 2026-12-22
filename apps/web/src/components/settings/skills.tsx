"use client";

import { Trash2Icon, UploadIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { clearSkills } from "@/components/chat/prompt-sources";
import { Button } from "@/components/ui/button";
import { API_URL, api } from "@/lib/api";
import { getToken } from "@/lib/auth-client";

import { Empty, Loading, Rows, SectionHead } from "./layout";
import { type Problem, SkillProblems } from "./skill-problems";

type Skill = { name: string; description: string };

export function SkillsSettings() {
	const [skills, setSkills] = useState<Skill[]>();
	const [problems, setProblems] = useState<Problem[]>([]);
	const [busy, setBusy] = useState<string>();
	const picked = useRef<HTMLInputElement>(null);

	useEffect(() => {
		void api.api.me.skills.$get().then(async (res) => {
			if (!res.ok) return toast.error("Could not load skills.");
			setSkills((await res.json()).skills);
		});
	}, []);

	async function upload(list: FileList | null) {
		if (!list?.length) return;
		const form = new FormData();
		for (const f of list) {
			form.append("files", f);
			form.append("paths", f.name);
		}
		setBusy("upload");
		setProblems([]);
		// FormData: the typed client only sends JSON.
		const res = await fetch(`${API_URL}/api/me/skills`, {
			method: "POST",
			headers: { authorization: `Bearer ${(await getToken()) ?? ""}` },
			body: form,
		}).catch(() => undefined);
		setBusy(undefined);
		const body = await res?.json().catch(() => ({}));
		if (res?.status === 422) {
			setProblems(body.problems);
			return toast.error("Not uploaded: some files aren't allowed.");
		}
		if (!res?.ok)
			return toast.error(
				res?.status === 413
					? "The skill is over 10 MB."
					: (body?.error ?? "Upload failed."),
			);
		clearSkills();
		setSkills((s) => [
			body as Skill,
			...(s ?? []).filter((x) => x.name !== body.name),
		]);
		toast.success(
			`Skill “${body.name}” saved. The assistant can use it from its next reply.`,
		);
	}

	async function remove(name: string) {
		setBusy(name);
		const res = await api.api.me.skills[":name"]
			.$delete({ param: { name } })
			.catch(() => undefined);
		setBusy(undefined);
		if (!res?.ok) return toast.error("Could not delete the skill.");
		clearSkills();
		setSkills((s) => s?.filter((x) => x.name !== name));
	}

	const reset = (e: React.ChangeEvent<HTMLInputElement>) => {
		void upload(e.target.files);
		e.target.value = "";
	};
	return (
		<>
			<SectionHead
				title="Skills"
				action={
					<Button
						size="sm"
						disabled={!!busy}
						onClick={() => picked.current?.click()}
					>
						<UploadIcon />
						{busy === "upload" ? "Checking…" : "Upload"}
					</Button>
				}
			>
				Your own procedures for tasks. Upload a skill as a .zip of its folder,
				or just its SKILL.md (name and description at the top) and files. The
				assistant reads a skill only when a task needs it. Skills can steer the
				assistant: upload only ones you trust.
			</SectionHead>
			<input
				ref={picked}
				type="file"
				multiple
				className="hidden"
				onChange={reset}
			/>
			<SkillProblems problems={problems} />
			<Rows>
				{skills === undefined && <Loading>Loading skills…</Loading>}
				{skills?.length === 0 && (
					<Empty>No skills yet. Upload a .zip or a SKILL.md.</Empty>
				)}
				{skills?.map((s) => (
					<div key={s.name} className="flex items-center gap-3 px-4 py-3">
						<div className="flex min-w-0 flex-1 flex-col gap-0.5">
							<span className="truncate text-sm font-medium">{s.name}</span>
							<span className="line-clamp-2 text-xs text-muted-foreground">
								{s.description}
							</span>
						</div>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label={`Delete ${s.name}`}
							className="text-muted-foreground hover:text-destructive"
							disabled={busy === s.name}
							onClick={() => void remove(s.name)}
						>
							<Trash2Icon />
						</Button>
					</div>
				))}
			</Rows>
		</>
	);
}
