import { PROVIDERS } from "./data";

// The model makers and apps it works with.
export function Logos() {
	return (
		<>
			{/* 3. MODELS */}
			<section
				className="trust-strip"
				id="models"
				aria-label="Supported AI models"
			>
				<div className="container">
					<p className="trust-title">Works with the models you already use</p>
					<div className="logo-marquee">
						<div className="logo-track">
							{/* Drawn twice for a seamless loop; the copy is hidden from screen readers. */}
							{["a", "b"].flatMap((copy) =>
								PROVIDERS.map(([slug, name]) => (
									<span
										className="logo-chip"
										key={`${copy}-${slug}`}
										aria-hidden={copy === "b"}
									>
										{/* biome-ignore lint/performance/noImgElement: tiny remote provider mark, like the model picker */}
										<img
											src={`https://models.dev/logos/${slug}.svg`}
											alt=""
											width={20}
											height={20}
										/>
										{name}
									</span>
								)),
							)}
						</div>
					</div>
					<p className="trust-note">
						About 50 providers, or bring your own API key.
					</p>
				</div>
			</section>
		</>
	);
}
