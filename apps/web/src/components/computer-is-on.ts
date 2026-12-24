import { api } from "@/lib/api";

// undefined: couldn't be asked. Asking never wakes it.
export const isOn = () =>
	api.api.me.computer.status
		.$get()
		.then(async (r) => (r.ok ? (await r.json()).on : undefined))
		.catch(() => undefined);
