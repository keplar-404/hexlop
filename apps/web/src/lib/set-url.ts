// Changes the address only. Native method: Next patches history.replaceState and would navigate.
export const setUrl = (path: string) =>
	History.prototype.replaceState.call(
		window.history,
		window.history.state,
		"",
		path,
	);
