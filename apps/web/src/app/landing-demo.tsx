"use client";

import { useRef } from "react";

// Put the demo video at apps/web/public/landing/demo.mp4 (or change this path).
const VIDEO = "/landing/demo.mp4";

// "Watch demo": a native <dialog> with the video. Esc and the backdrop close it.
export function DemoVideo() {
	const dialog = useRef<HTMLDialogElement>(null);
	const video = useRef<HTMLVideoElement>(null);
	const close = () => {
		video.current?.pause();
		dialog.current?.close();
	};
	return (
		<>
			<button
				type="button"
				className="btn btn-outline-dark"
				onClick={() => {
					dialog.current?.showModal();
					void video.current?.play().catch(() => {});
				}}
			>
				<svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24">
					<path d="M7 4v16l13-8z" fill="currentColor" />
				</svg>
				Watch demo
			</button>
			<dialog
				ref={dialog}
				className="demo-dialog"
				aria-label="Hexlop demo video"
				onClose={() => video.current?.pause()}
				onClick={(e) => {
					if (e.target === e.currentTarget) close();
				}}
				onKeyDown={(e) => {
					if (e.key === "Escape") close();
				}}
			>
				<div className="demo-frame">
					<button
						type="button"
						className="demo-close"
						aria-label="Close video"
						onClick={close}
					>
						×
					</button>
					{/* biome-ignore lint/a11y/useMediaCaption: captions come with the final video */}
					<video
						ref={video}
						src={VIDEO}
						controls
						playsInline
						preload="none"
						poster="/landing/app.webp"
					/>
				</div>
			</dialog>
		</>
	);
}
