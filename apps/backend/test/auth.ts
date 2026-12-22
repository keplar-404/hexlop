import { exportJWK, generateKeyPair, SignJWT } from "jose";

// A local JWKS server and signed tokens, so tests call the real routes as any user.
export async function testAuth() {
	const { publicKey, privateKey } = await generateKeyPair("EdDSA");
	const jwk = { ...(await exportJWK(publicKey)), alg: "EdDSA", kid: "test" };
	const keys = Bun.serve({
		port: 0,
		fetch: () => Response.json({ keys: [jwk] }),
	});
	const issuer = `http://localhost:${keys.port}`;
	const tokenFor = (sub: string) =>
		new SignJWT({ email: "t@example.com" })
			.setProtectedHeader({ alg: "EdDSA", kid: "test" })
			.setSubject(sub)
			.setIssuer(issuer)
			.setAudience(issuer)
			.setExpirationTime("5m")
			.sign(privateKey);
	return { keys, issuer, tokenFor };
}
