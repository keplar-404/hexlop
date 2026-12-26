// A page of the website for a messenger's link or button. Null in local dev: phones can't open it.
export const site = (path: string) => {
	const base = process.env.WORKFLOW_LOCAL_BASE_URL;
	return base?.startsWith("https://") ? new URL(path, base).href : null;
};
