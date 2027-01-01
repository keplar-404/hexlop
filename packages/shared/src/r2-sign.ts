import { FILE_URL_TTL_SECONDS, type FileMetadata } from "./files";
import { config, presigner, s3, sdk } from "./r2";

export async function presignUpload(
	key: string,
	// No size: our own services write files whose size isn't known yet. A browser's upload always has one.
	meta: Omit<FileMetadata, "size"> & { size?: number },
	expiresIn = 60,
) {
	const [{ PutObjectCommand }, { getSignedUrl }] = await Promise.all([
		sdk(),
		presigner(),
	]);
	return getSignedUrl(
		await s3(),
		new PutObjectCommand({
			Bucket: config().bucket,
			Key: key,
			ContentLength: meta.size,
			ContentType: meta.type,
		}),
		{
			expiresIn,
			// Sign type and length so callers can't swap them.
			signableHeaders: new Set(["content-length", "content-type"]),
		},
	);
}

function disposition(name: string, inline = false) {
	return `${inline ? "inline" : "attachment"}; filename="${name.replace(/["\\\r\n]/g, "_")}"`;
}

const MAX_PRESIGN_SECONDS = 7 * 24 * 60 * 60;

export async function presignDownload(
	key: string,
	name: string,
	expiresIn = FILE_URL_TTL_SECONDS,
	inline = false,
) {
	const [{ GetObjectCommand }, { getSignedUrl }] = await Promise.all([
		sdk(),
		presigner(),
	]);
	return getSignedUrl(
		await s3(),
		new GetObjectCommand({
			Bucket: config().bucket,
			Key: key,
			ResponseContentDisposition: disposition(name, inline),
			ResponseCacheControl: `private, max-age=${expiresIn}`,
		}),
		// Window-aligned signing keeps URLs cache-stable; SigV4 caps at 7 days.
		// shortcut: long links aren't cache-stable, fine while only the agent asks.
		expiresIn * 2 <= MAX_PRESIGN_SECONDS
			? {
					signingDate: new Date(
						Math.floor(Date.now() / (expiresIn * 1000)) * expiresIn * 1000,
					),
					expiresIn: expiresIn * 2,
				}
			: { expiresIn: Math.min(expiresIn, MAX_PRESIGN_SECONDS) },
	);
}
