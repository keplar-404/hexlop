// Every address inside the app: the web links to them, the backend and the agent hand them out.
export const HOME = "/dh";
export const chatPath = (id: string) => `${HOME}/c/${encodeURIComponent(id)}`;
export const chatIdOf = (path: string) => path.match(/^\/dh\/c\/([^/]+)/)?.[1];
export const settingsPath = (section: string) => `${HOME}/settings/${section}`;
export const routinePath = (id: string) => `${HOME}/routines/${id}`;
export const runPath = (id: string, chatId: string) =>
	`${routinePath(id)}/runs/${chatId}`;

// Where a sign-in on another site may send the user back to: only pages of the app, so no open redirect.
export const RETURN_TO = /^\/dh(\/[\w-]*)*$/;

// The pages of files uploaded in Settings > Upload files.
export const LIBRARY = `${HOME}/library`;
export const filePath = (id: string) => `${LIBRARY}/${id}`;
// What a source chip opens: the file, at the passage.
export const passagePath = (fileId: string, n: number) =>
	`${filePath(fileId)}/${n}`;
