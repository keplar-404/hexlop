import { FilePage } from "@/features/library/file-page";

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return <FilePage key={id} id={id} />;
}
