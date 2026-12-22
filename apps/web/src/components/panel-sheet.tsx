"use client";

import { RightPanel } from "@/components/right-panel";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

// Below laptop width the right panel opens as a full-width sheet.
export function PanelSheet({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	return (
		<Sheet open={open} onOpenChange={onOpenChange}>
			<SheetContent
				side="right"
				className="gap-0 bg-sidebar p-0 pt-12 data-[side=right]:w-full data-[side=right]:sm:max-w-none"
			>
				<SheetTitle className="sr-only">Side panel</SheetTitle>
				{open && <RightPanel />}
			</SheetContent>
		</Sheet>
	);
}
