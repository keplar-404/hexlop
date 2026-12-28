import Image from "next/image";

// A whole page with one message: a wrong address, a crash.
export function MessagePage({
	title,
	text,
	children,
}: {
	title: string;
	text: string;
	children: React.ReactNode;
}) {
	return (
		<main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6 text-center text-foreground">
			<Image
				src="/icon.png"
				alt="Hexlop"
				width={72}
				height={72}
				loading="eager"
				className="rounded-2xl"
			/>
			<div className="space-y-2">
				<h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
				<p className="max-w-sm text-sm text-muted-foreground">{text}</p>
			</div>
			{children}
		</main>
	);
}
