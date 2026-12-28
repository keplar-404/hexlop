"use client";

import "./globals.css";
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import { MessagePage } from "@/components/message-page";
import { Button } from "@/components/ui/button";
import { fonts } from "@/lib/fonts";

// React render errors that nothing else caught go to Sentry. This replaces the root layout, so it
// brings its own styles and title.
export default function GlobalError({
	error,
	retry,
}: {
	error: unknown;
	retry: () => void;
}) {
	useEffect(() => {
		Sentry.captureException(error);
	}, [error]);
	return (
		<html lang="en" className={`dark h-full antialiased ${fonts}`}>
			<body>
				<title>Something went wrong · Hexlop</title>
				<MessagePage
					title="Something went wrong"
					text="It's our fault, not yours, and we've been told about it. Please try again."
				>
					<Button onClick={() => retry()}>Try again</Button>
				</MessagePage>
			</body>
		</html>
	);
}
