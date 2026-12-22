import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// ---- Secrets at rest: AES-256-GCM, user+provider as associated data.
function masterKey(name = "PROVIDER_KEY_SECRET") {
	const key = Buffer.from(process.env[name] ?? "", "base64");
	if (key.length !== 32) throw new Error(`${name} must be 32 bytes, base64`);
	return key;
}

const aad = (userId: string, provider: string) =>
	Buffer.from(`${userId}\n${provider}`);

export function encryptKey(userId: string, provider: string, plain: string) {
	const iv = randomBytes(12);
	const c = createCipheriv("aes-256-gcm", masterKey(), iv);
	c.setAAD(aad(userId, provider));
	const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
	return `v1:${Buffer.concat([iv, c.getAuthTag(), body]).toString("base64")}`;
}

export function decryptKey(userId: string, provider: string, sealed: string) {
	if (!sealed.startsWith("v1:")) throw new Error("Unknown key format");
	const raw = Buffer.from(sealed.slice(3), "base64");
	const open = (key: Buffer) => {
		const d = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
		d.setAAD(aad(userId, provider));
		d.setAuthTag(raw.subarray(12, 28));
		return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString(
			"utf8",
		);
	};
	try {
		return open(masterKey());
	} catch (e) {
		// Sealed before a rotation: previous key opens it until providers:reseal.
		if (!process.env.PROVIDER_KEY_SECRET_PREVIOUS) throw e;
		return open(masterKey("PROVIDER_KEY_SECRET_PREVIOUS"));
	}
}
