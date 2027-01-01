import { UploadIcon } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";

export function AddFiles({
	progress,
	disabled,
	onFiles,
}: {
	progress?: string;
	disabled: boolean;
	onFiles: (files: File[]) => void;
}) {
	const input = useRef<HTMLInputElement>(null);
	return (
		<>
			<Button
				disabled={!!progress || disabled}
				onClick={() => input.current?.click()}
			>
				<UploadIcon /> {progress ?? "Add files"}
			</Button>
			<input
				ref={input}
				type="file"
				multiple
				hidden
				onChange={(e) => {
					onFiles([...(e.target.files ?? [])]);
					e.target.value = "";
				}}
			/>
		</>
	);
}
