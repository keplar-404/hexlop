"use client";

import { MAX_MEMBERS, newGroup } from "@repo/shared/groups-input";
import { chatPath } from "@repo/shared/paths";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api, errorOf, notifyChatsChanged } from "@/lib/api";
import { type CachedListItem, getCachedList } from "@/lib/chat-cache";
import { AgentPicker } from "./agent-picker";
import { type GroupItem, loadGroups, useGroups } from "./data";
import { DeleteGroupButton } from "./delete-group";

// New group, or edit one (`group` given): rename, add or remove agents, delete.
export function CreateGroupDialog({
	open,
	onOpenChange,
	group,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	group?: GroupItem;
}) {
	const router = useRouter();
	const [agents, setAgents] = useState<CachedListItem[]>();
	const [picked, setPicked] = useState<string[]>([]);
	const [deleting, setDeleting] = useState(false);
	const groups = useGroups();
	// A group is a chat too: never a member.
	const choices = agents?.filter((a) => !groups?.some((g) => g.id === a.id));

	// The sidebar's cached chat list: no request.
	useEffect(() => {
		if (!open) return;
		setPicked(group?.members ?? []);
		setDeleting(false);
		void getCachedList().then((l) =>
			setAgents((l ?? []).filter((c) => !c.admin)),
		);
	}, [open, group]);

	const [error, submit, pending] = useActionState(
		async (_: string | undefined, form: FormData) => {
			const parsed = newGroup.safeParse({
				name: form.get("name"),
				members: picked,
			});
			if (!parsed.success) return parsed.error.issues[0]?.message;
			const res = await (group
				? api.api.groups[":id"].$put({
						param: { id: group.id },
						json: parsed.data,
					})
				: api.api.groups.$post({ json: parsed.data })
			).catch(() => undefined);
			if (!res?.ok)
				return errorOf(
					res,
					`Could not ${group ? "save" : "create"} the group.`,
				);
			onOpenChange(false);
			void loadGroups(true);
			if (group) return void notifyChatsChanged();
			const { id } = (await res.json()) as { id: string };
			notifyChatsChanged();
			router.push(chatPath(id));
		},
		undefined,
	);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent>
				<form action={submit} className="contents">
					<DialogHeader>
						<DialogTitle>{group ? "Edit group" : "New group"}</DialogTitle>
						<DialogDescription>
							Your Admin agent is always in. Pick up to {MAX_MEMBERS} other
							agents.
						</DialogDescription>
					</DialogHeader>
					<FieldGroup>
						<Field>
							<FieldLabel htmlFor="group-name">Name</FieldLabel>
							<Input
								id="group-name"
								name="name"
								maxLength={60}
								defaultValue={group?.name}
								placeholder="Launch team"
								required
							/>
						</Field>
						<Field>
							<FieldLabel>Agents</FieldLabel>
							<AgentPicker
								choices={choices}
								picked={picked}
								setPicked={setPicked}
							/>
						</Field>
						{error && <FieldError>{error}</FieldError>}
					</FieldGroup>
					<DialogFooter>
						{group && (
							<DeleteGroupButton
								group={group}
								pending={pending}
								deleting={deleting}
								setDeleting={setDeleting}
								onDeleted={() => onOpenChange(false)}
							/>
						)}
						<Button
							type="submit"
							disabled={pending || deleting || !picked.length}
						>
							{pending
								? group
									? "Saving…"
									: "Creating…"
								: group
									? "Save"
									: "Create group"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
