import { MAX_FILE_BYTES } from "@repo/shared/files";
import { unzip } from "fflate";
import { api, errorOf } from "@/lib/api";

// One request signs 20 links; one upload takes 100 files.
const BATCH = 20;
const MAX_AT_ONCE = 100;
const MAX_UNZIPPED = 1024 ** 3;
const MAX_IN_ZIP = 2_000;

const isZip = (f: File) => /\.zip$/i.test(f.name);

// A zip is opened here, in the user's own browser: a harmful one never reaches our servers.
async function filesInZip(zip: File): Promise<File[]> {
	const bytes = new Uint8Array(await zip.arrayBuffer());
	let total = 0;
	let count = 0;
	const found = await new Promise<Record<string, Uint8Array>>((ok, no) =>
		unzip(
			bytes,
			{
				// The sizes a zip claims are checked before anything is unpacked.
				filter: (f) => {
					const skip =
						f.name.endsWith("/") || /(^|\/)(\.|__MACOSX\/)/.test(f.name);
					if (skip || f.originalSize > MAX_FILE_BYTES) return false;
					total += f.originalSize;
					count++;
					return total <= MAX_UNZIPPED && count <= MAX_IN_ZIP;
				},
			},
			(error, data) => (error ? no(error) : ok(data)),
		),
	);
	if (total > MAX_UNZIPPED || count > MAX_IN_ZIP)
		throw new Error(`${zip.name} holds too much. Unpack it and add parts.`);
	return Object.entries(found).map(
		([path, data]) =>
			new File([data as BlobPart], path.split("/").pop() ?? "file"),
	);
}

async function sendBatch(files: File[]): Promise<string[]> {
	const res = await api.api.library.upload.$post({
		json: { files: files.map((f) => ({ name: f.name, size: f.size })) },
	});
	if (!res.ok) throw new Error(await errorOf(res, "Upload failed."));
	const problems: string[] = [];
	const sent = await Promise.all(
		(await res.json()).files.map(async (slot, i) => {
			const file = files[i];
			if ("error" in slot) {
				problems.push(`${file.name}: ${slot.error}`);
				return [];
			}
			const put = await fetch(slot.put, {
				method: "PUT",
				headers: { "content-type": slot.type },
				body: file,
			}).catch(() => undefined);
			if (put?.ok) return [slot.id];
			problems.push(`${file.name}: the upload was cut off. Add it again.`);
			return [];
		}),
	);
	const ids = sent.flat();
	if (ids.length) {
		const started = await api.api.library.start.$post({ json: { ids } });
		if (!started.ok) throw new Error(await errorOf(started, "Upload failed."));
		for (const f of (await started.json()).files)
			if ("error" in f && f.error) {
				const at = sent.findIndex((x) => x[0] === f.id);
				problems.push(`${files[at]?.name}: ${f.error}`);
			}
	}
	return problems;
}

// Up to 100 files. Returns what went wrong, one line a file.
export async function uploadAll(
	picked: File[],
	onProgress: (done: number, all: number) => void,
) {
	const problems: string[] = [];
	const files: File[] = [];
	for (const f of picked) {
		if (isZip(f))
			await filesInZip(f).then(
				(inside) => files.push(...inside),
				(e) => problems.push(e.message || `${f.name} can't be opened.`),
			);
		else files.push(f);
	}
	const fine = files.filter((f) => {
		if (f.size > 0 && f.size <= MAX_FILE_BYTES) return true;
		problems.push(
			`${f.name}: ${f.size ? `over ${MAX_FILE_BYTES / 1024 ** 2} MB` : "is empty"}.`,
		);
		return false;
	});
	const extra = fine.splice(MAX_AT_ONCE).length;
	if (extra)
		problems.push(
			`Only ${MAX_AT_ONCE} files fit in one upload. Add the other ${extra} next.`,
		);
	for (let i = 0; i < fine.length; i += BATCH) {
		onProgress(i, fine.length);
		try {
			problems.push(...(await sendBatch(fine.slice(i, i + BATCH))));
		} catch (e) {
			// Out of credits or today's allowance: the rest would fail the same way.
			problems.push((e as Error).message);
			break;
		}
	}
	return problems;
}
