import { useCallback } from "react";
import { create } from "zustand";

const useStore = create<Record<string, unknown>>(() => ({}));

// Like useState, but it outlives the component: a chat that is drawn anew for another session keeps what
// the user was typing. Gone when the page is reloaded.
export function useKept<T>(key: string, initial: T) {
	const value = useStore((s) => (key in s ? (s[key] as T) : initial));
	// biome-ignore lint/correctness/useExhaustiveDependencies: the initial value counts once, as in useState
	const set = useCallback(
		(next: T | ((old: T) => T)) =>
			useStore.setState((s) => ({
				[key]:
					next instanceof Function
						? next(key in s ? (s[key] as T) : initial)
						: next,
			})),
		[key],
	);
	return [value, set] as const;
}
