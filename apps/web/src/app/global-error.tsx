"use client";

import * as Sentry from "@sentry/nextjs";
import NextError from "next/error";
import { useEffect } from "react";

// React render errors that nothing else caught go to Sentry.
export default function GlobalError({ error }: { error: Error }) {
	useEffect(() => {
		Sentry.captureException(error);
	}, [error]);
	return (
		<html lang="en">
			<body>
				<NextError statusCode={0} />
			</body>
		</html>
	);
}
