import { FilePage } from "@/features/library/file-page";

// What a source chip opens: the file, at the passage.
export default async function Page({
	params,
}: {
	params: Promise<{ id: string; n: string }>;
}) {
	const { id, n } = await params;
	return <FilePage key={`${id}/${n}`} id={id} n={Number(n) || 0} />;
}
