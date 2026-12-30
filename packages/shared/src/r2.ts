export function config() {
	const accountId = process.env.R2_ACCOUNT_ID;
	const accessKeyId = process.env.R2_ACCESS_KEY_ID;
	const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
	const bucket = process.env.R2_BUCKET;
	if (!accountId || !accessKeyId || !secretAccessKey || !bucket)
		throw new Error("R2 storage is not configured");
	return { accountId, accessKeyId, secretAccessKey, bucket };
}

let client: Promise<import("@aws-sdk/client-s3").S3Client> | undefined;
export const s3 = () => {
	client ??= import("@aws-sdk/client-s3").then(({ S3Client }) => {
		const c = config();
		return new S3Client({
			region: "auto",
			endpoint: `https://${c.accountId}.r2.cloudflarestorage.com`,
			credentials: {
				accessKeyId: c.accessKeyId,
				secretAccessKey: c.secretAccessKey,
			},
		});
	});
	return client;
};
export const sdk = () => import("@aws-sdk/client-s3");
export const presigner = () => import("@aws-sdk/s3-request-presigner");

export type Head = { size: number; type: string; at: number; etag?: string };

// A file's size, type, age and first bytes in one read; null when there is no such file (or it is empty).
export async function startOf(
	key: string,
): Promise<(Head & { start: Uint8Array }) | null> {
	const { GetObjectCommand } = await sdk();
	try {
		const r = await (await s3()).send(
			new GetObjectCommand({
				Bucket: config().bucket,
				Key: key,
				Range: "bytes=0-511",
			}),
		);
		return {
			size: Number(r.ContentRange?.split("/")[1] ?? r.ContentLength ?? 0),
			type: r.ContentType ?? "",
			at: r.LastModified?.getTime() ?? Date.now(),
			etag: r.ETag,
			start: (await r.Body?.transformToByteArray()) ?? new Uint8Array(),
		};
	} catch (error) {
		if (/^(NoSuchKey|InvalidRange)$/.test((error as Error).name)) return null;
		throw error;
	}
}

export async function deleteFile(key: string) {
	const { DeleteObjectCommand } = await sdk();
	await (await s3()).send(
		new DeleteObjectCommand({ Bucket: config().bucket, Key: key }),
	);
}

export type DeleteFilesResult = { deleted: string[]; failed: string[] };

export async function deleteFiles(keys: string[]): Promise<DeleteFilesResult> {
	if (keys.length === 0) return { deleted: [], failed: [] };
	const { DeleteObjectsCommand } = await sdk();
	const deleted = new Set<string>();
	const failed = new Set<string>();
	for (let i = 0; i < keys.length; i += 1000) {
		const batch = keys.slice(i, i + 1000);
		try {
			const res = await (await s3()).send(
				new DeleteObjectsCommand({
					Bucket: config().bucket,
					Delete: {
						Objects: batch.map((Key) => ({ Key })),
						Quiet: true,
					},
				}),
			);
			for (const error of res.Errors ?? []) {
				if (error.Key) failed.add(error.Key);
			}
			for (const key of batch) if (!failed.has(key)) deleted.add(key);
		} catch (error) {
			console.error("batch R2 delete failed", error);
			for (const key of batch) failed.add(key);
		}
	}
	return { deleted: [...deleted], failed: [...failed] };
}

// Up to 1,000 files at a time, so a long list never sits in memory at once.
export async function* filePages(prefix: string) {
	const { ListObjectsV2Command } = await sdk();
	let token: string | undefined;
	do {
		const page = await (await s3()).send(
			new ListObjectsV2Command({
				Bucket: config().bucket,
				Prefix: prefix,
				ContinuationToken: token,
			}),
		);
		yield (page.Contents ?? []).flatMap((o) =>
			o.Key
				? [
						{
							key: o.Key,
							size: o.Size ?? 0,
							at: o.LastModified?.toISOString() ?? "",
						},
					]
				: [],
		);
		token = page.NextContinuationToken;
	} while (token);
}

export async function listFiles(prefix: string) {
	const files: { key: string; size: number; at: string }[] = [];
	for await (const page of filePages(prefix)) files.push(...page);
	return files.sort((a, b) => a.at.localeCompare(b.at));
}

export async function deletePrefix(prefix: string) {
	return deleteFiles((await listFiles(prefix)).map((f) => f.key));
}

export async function putFile(key: string, bytes: Uint8Array, type: string) {
	const { PutObjectCommand } = await sdk();
	await (await s3()).send(
		new PutObjectCommand({
			Bucket: config().bucket,
			Key: key,
			Body: bytes,
			ContentType: type,
		}),
	);
}

export async function getText(key: string) {
	const { GetObjectCommand } = await sdk();
	const res = await (await s3()).send(
		new GetObjectCommand({ Bucket: config().bucket, Key: key }),
	);
	return (await res.Body?.transformToString("utf-8")) ?? "";
}
