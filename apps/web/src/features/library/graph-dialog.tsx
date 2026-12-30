"use client";

import { MaximizeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { GraphView } from "./graph-view";

// The graph in a pop-up as big as the screen: all files, or one.
export function GraphDialog({ file, label }: { file?: string; label: string }) {
	return (
		<Dialog>
			<DialogTrigger render={<Button size="sm" variant="outline" />}>
				<MaximizeIcon /> {label}
			</DialogTrigger>
			<DialogContent className="flex h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[calc(100vw-2rem)]">
				<DialogTitle className="flex h-14 shrink-0 items-center px-5 text-base">
					Knowledge graph
				</DialogTitle>
				<div className="min-h-0 flex-1">
					<GraphView file={file} />
				</div>
			</DialogContent>
		</Dialog>
	);
}
