import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

type Json<T extends (...a: never[]) => Promise<{ json(): Promise<unknown> }>> =
	Awaited<ReturnType<Awaited<ReturnType<T>>["json"]>>;
type ListRes = Json<typeof api.api.library.$get>;
export type LibraryFile = ListRes["files"][number];
export type Graph = Extract<
	Json<typeof api.api.library.graph.$get>,
	{ dots: unknown }
>;
type OneRes = Json<(typeof api.api.library)[":id"]["$get"]>;
export type OneFile = Extract<OneRes, { file: unknown }>;

const POLL_MS = 4_000;
// An upload link works for 10 minutes: older than that, the upload was cut off.
export const isUploading = (f: LibraryFile) =>
	f.status === "uploading" &&
	Date.now() - new Date(f.createdAt).getTime() < 10 * 60_000;
export const isBusy = (f: LibraryFile) =>
	f.status === "working" || isUploading(f);

// The files, asked for again only while one is being read (an idle database can sleep).
export function useLibrary() {
	const [data, setData] = useState<ListRes>();
	const [failed, setFailed] = useState(false);
	const refresh = useCallback(async () => {
		const res = await api.api.library.$get().catch(() => undefined);
		setFailed(!res?.ok);
		if (res?.ok) setData(await res.json());
	}, []);
	useEffect(() => {
		void refresh();
		void api.api.library.wake.$post().catch(() => {});
	}, [refresh]);
	const busy = !!data?.files.some(
		(f) =>
			isBusy(f) ||
			(!f.graphed &&
				f.status === "ready" &&
				Date.now() - new Date(f.createdAt).getTime() < 30 * 60_000),
	);
	useEffect(() => {
		if (!busy) return;
		const timer = setInterval(() => {
			if (!document.hidden) void refresh();
		}, POLL_MS);
		return () => clearInterval(timer);
	}, [busy, refresh]);
	return { data, failed, refresh };
}
