"use client";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useMessageScrollerScrollable } from "@/components/ui/message-scroller";

export const PAGE = 20;

export function OlderMessages({
	hidden,
	onMore,
}: {
	hidden: number;
	onMore: () => void;
}) {
	const { start } = useMessageScrollerScrollable();
	// biome-ignore lint/correctness/useExhaustiveDependencies: load when the top is reached
	useEffect(() => {
		if (hidden > 0 && !start) onMore();
	}, [hidden, start]);
	if (hidden === 0) return null;
	return (
		<Button
			variant="outline"
			size="xs"
			className="absolute top-2 left-1/2 z-10 -translate-x-1/2"
			onClick={onMore}
		>
			Show {Math.min(hidden, PAGE)} earlier messages
		</Button>
	);
}
