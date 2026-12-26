// The body, or null once it passes `max` bytes (stops reading there). For public webhook addresses.
export async function readCapped(request: Request, max: number) {
	if (Number(request.headers.get("content-length") ?? 0) > max) return null;
	const chunks: Uint8Array[] = [];
	let size = 0;
	for await (const chunk of request.body ?? []) {
		size += chunk.byteLength;
		if (size > max) return null;
		chunks.push(chunk);
	}
	return Buffer.concat(chunks);
}
