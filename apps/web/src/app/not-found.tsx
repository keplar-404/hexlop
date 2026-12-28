import { HOME } from "@repo/shared/paths";
import type { Metadata } from "next";
import Link from "next/link";
import { MessagePage } from "@/components/message-page";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
	return (
		<MessagePage
			title="We can't find this page"
			text="The address may be wrong, or the page was moved or deleted."
		>
			<Button nativeButton={false} render={<Link href={HOME} />}>
				Go to Hexlop
			</Button>
		</MessagePage>
	);
}
