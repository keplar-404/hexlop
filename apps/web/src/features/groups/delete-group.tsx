"use client";

import { chatPath, HOME } from "@repo/shared/paths";
import { LoaderCircleIcon, Trash2Icon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, errorOf, notifyChatsChanged } from "@/lib/api";
import { dropCachedChat, forgetChatCheck } from "@/lib/chat-cache";
import { type GroupItem, loadGroups } from "./data";

// Deletes the group; leaves its chat if it is open.
export function DeleteGroupButton({
	group,
	pending,
	deleting,
	setDeleting,
	onDeleted,
}: {
	group: GroupItem;
	pending: boolean;
	deleting: boolean;
	setDeleting: (on: boolean) => void;
	onDeleted: () => void;
}) {
	const router = useRouter();
	const pathname = usePathname();
	async function remove() {
		// Loading until the group is gone; only a failure gives the button back.
		setDeleting(true);
		const res = await api.api.groups[":id"]
			.$delete({ param: { id: group.id } })
			.catch(() => undefined);
		if (!res?.ok) {
			setDeleting(false);
			return void toast.error(
				await errorOf(res, "Could not delete the group."),
			);
		}
		onDeleted();
		void dropCachedChat(group.id);
		forgetChatCheck(group.id);
		void loadGroups(true);
		notifyChatsChanged();
		if (pathname === chatPath(group.id)) router.push(HOME);
	}
	return (
		<Button
			type="button"
			variant="destructive"
			className="mr-auto"
			disabled={deleting || pending}
			onClick={() => void remove()}
		>
			{deleting ? (
				<LoaderCircleIcon data-icon="inline-start" className="animate-spin" />
			) : (
				<Trash2Icon data-icon="inline-start" />
			)}
			{deleting ? "Deleting…" : "Delete group"}
		</Button>
	);
}
