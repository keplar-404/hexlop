// fal.ai over plain HTTP. A call never repeats itself: a second try could pay for a second result.
const QUEUE = "https://queue.fal.run/";

export const falOn = () => !!process.env.FAL_KEY;

type Failed = { error: string };
type Sent = { id: string; status: string; response: string };

const call = (url: string, body?: object, timeoutMs = 60_000) =>
	fetch(url, {
		method: body ? "POST" : "GET",
		headers: {
			authorization: `Key ${process.env.FAL_KEY}`,
			"content-type": "application/json",
			// fal keeps no history of what users ask for, and deletes what it made after a day: we save our own copy.
			"x-fal-store-io": "0",
			"x-fal-object-lifecycle-preference": JSON.stringify({
				expiration_duration_seconds: 86_400,
			}),
		},
		body: body && JSON.stringify(body),
		signal: AbortSignal.timeout(timeoutMs),
	});

async function answer<T>(res: Response): Promise<T | Failed> {
	if (res.ok) return (await res.json()) as T;
	const text = (await res.text()).slice(0, 500);
	// Our key or our balance: nothing the user can fix, and none of their business.
	if (res.status === 401 || res.status === 402 || res.status === 403) {
		console.error("fal refused our key", res.status, text);
		return { error: "This model isn't available right now." };
	}
	return { error: `The model refused this (${res.status}): ${text}` };
}

const failed = (e: unknown): Failed => ({
	error: `The model didn't answer: ${String(e)}`,
});

// Waits for the result: for quick work (an image, an upload).
export const falRun = <T>(run: string, body: object, timeoutMs: number) =>
	call(`https://fal.run/${run}`, body, timeoutMs)
		.then((r) => answer<T>(r))
		.catch(failed);

// Long work: answers at once with the addresses to ask later.
export async function falSubmit(
	run: string,
	body: object,
): Promise<Sent | Failed> {
	const r = await call(QUEUE + run, body)
		.then((res) =>
			answer<{
				request_id: string;
				status_url: string;
				response_url: string;
			}>(res),
		)
		.catch(failed);
	if ("error" in r) return r;
	return { id: r.request_id, status: r.status_url, response: r.response_url };
}

// A GET of one of those addresses. Our key goes along, so to fal's queue only.
export async function falGet<T>(url: string) {
	if (!url.startsWith(QUEUE)) throw new Error("Not a fal address");
	const res = await call(url);
	// Worth another try; the step that asked does it.
	if (res.status === 429 || res.status >= 500)
		throw new Error(`fal answered ${res.status}`);
	return answer<T>(res);
}
