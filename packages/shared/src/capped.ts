// Map.set with a size cap for per-process caches: at the cap, the oldest entry (insertion order) goes.
export function setCapped<K, V>(map: Map<K, V>, key: K, value: V, max: number) {
	if (map.size >= max) {
		const oldest = map.keys().next();
		if (!oldest.done) map.delete(oldest.value);
	}
	map.set(key, value);
}
