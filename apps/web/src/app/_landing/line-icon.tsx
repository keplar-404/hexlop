import type { ReactNode } from "react";

// The landing page's thin line icons: one stroke style, the shapes are the children.
export function LineIcon({
	size = 16,
	children,
}: {
	size?: number;
	children: ReactNode;
}) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.75"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			{children}
		</svg>
	);
}
