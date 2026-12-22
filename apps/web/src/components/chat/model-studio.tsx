"use client";

// The prompt bar's model pickers (chat, vision, image, video), one pop-up each,
// laid out after T3 Chat's: a logo rail to narrow by maker, two-line rows with
// cost and capability marks, a search box on top.
import {
	type Effort,
	type ModelOption,
	mediaModels,
	visionModels,
} from "@repo/shared/models";
import { models } from "@repo/shared/models-list";
import {
	BrainIcon,
	ChevronDownIcon,
	EyeIcon,
	ImageIcon,
	KeyRoundIcon,
	SearchIcon,
	WandSparklesIcon,
} from "lucide-react";
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { InputGroupButton } from "@/components/ui/input-group";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useOwnMedia, useOwnModels } from "@/lib/providers";
import { cn } from "@/lib/utils";
import {
	effortNames,
	getImageModels,
	type ImageModel,
	ProviderLogo,
} from "./pickers";

type Cap = "vision" | "reasoning" | "edits";
type Row = {
	id: string;
	name: string;
	note: string;
	// Rail group: a maker for our models, `byok:<provider>` for the user's key.
	group: string;
	logo: string;
	cost?: string;
	caps: Cap[];
};

const CAPS: Record<Cap, { icon: typeof EyeIcon; label: string; tint: string }> =
	{
		vision: {
			icon: EyeIcon,
			label: "Reads images",
			tint: "text-emerald-400 bg-emerald-400/10",
		},
		reasoning: {
			icon: BrainIcon,
			label: "Reasons before answering",
			tint: "text-violet-400 bg-violet-400/10",
		},
		edits: {
			icon: WandSparklesIcon,
			label: "Edits images too",
			tint: "text-sky-400 bg-sky-400/10",
		},
	};

const labOf = (id: string) => id.split("/")[0];
// Input price per million tokens → $ tiers, like T3's.
const tier = (m: ModelOption) => {
	const p = m.price[0];
	if (m.id.startsWith("byok:")) return "Your key";
	if (p === 0) return "Free";
	return p < 0.5 ? "$" : p < 2 ? "$$" : "$$$";
};

function Picker({
	rows,
	value,
	onChange,
	label,
	trigger,
	search,
	footer,
}: {
	rows: Row[];
	value: string;
	onChange: (v: string) => void;
	label: string;
	trigger: ReactNode;
	search: string;
	// Gets `close`, so a choice made there (reasoning) can end the pick.
	footer?: (close: () => void) => ReactNode;
}) {
	const [open, setOpen] = useState(false);
	const [group, setGroup] = useState<string | null>(null);
	const [query, setQuery] = useState("");
	const input = useRef<HTMLInputElement>(null);
	const groups = [...new Set(rows.map((r) => r.group))];
	// Short lists have no rail, so they show whole; long ones show one maker at a time.
	// Your-key models always get the rail, so they never mix with ours.
	const railed =
		groups.length > 1 &&
		(rows.length > 8 || groups.some((g) => g.startsWith("byok:")));
	const groupOf = (id: string) =>
		rows.find((r) => r.id === id)?.group ?? groups[0] ?? null;
	const q = query.trim().toLowerCase();
	const shown = rows.filter(
		(r) =>
			// Search looks across every maker; otherwise only the picked one.
			(!railed || q !== "" || r.group === group) &&
			`${r.name} ${r.group} ${r.note}`.toLowerCase().includes(q),
	);
	const choose = (id: string) => {
		onChange(id);
		// A model that reasons stays open for its reasoning choice; any other closes.
		const reasons = rows.find((r) => r.id === id)?.caps.includes("reasoning");
		if (!(footer && reasons)) setOpen(false);
	};
	// Up/down walks the rows; up from the first row goes back to search.
	const walk = (ev: React.KeyboardEvent) => {
		if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp") return;
		const list = [
			...(ev.currentTarget
				.closest("[data-picker]")
				?.querySelectorAll<HTMLButtonElement>("[data-model]") ?? []),
		];
		const at = list.indexOf(document.activeElement as HTMLButtonElement);
		ev.preventDefault();
		const next =
			ev.key === "ArrowDown"
				? list[Math.min(at + 1, list.length - 1)]
				: list[at - 1];
		(next ?? input.current)?.focus();
	};
	const railItem = (g: string | null, icon: ReactNode, name: string) => (
		<button
			key={g ?? "all"}
			type="button"
			aria-pressed={group === g}
			aria-label={name}
			title={name}
			onClick={() => setGroup(g)}
			className={cn(
				"relative grid size-9 shrink-0 place-items-center rounded-lg outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 [&_img]:size-4.5",
				group === g
					? "bg-foreground/10"
					: "opacity-70 hover:bg-foreground/5 hover:opacity-100",
			)}
		>
			{icon}
		</button>
	);

	return (
		<Popover
			open={open}
			onOpenChange={(o) => {
				setOpen(o);
				if (o) {
					setGroup(groupOf(value));
					setQuery("");
				}
			}}
		>
			<PopoverTrigger
				render={
					<InputGroupButton
						size="sm"
						variant="outline"
						aria-label={label}
						className="min-w-0"
					/>
				}
			>
				{trigger}
			</PopoverTrigger>
			<PopoverContent
				data-picker
				align="start"
				side="top"
				sideOffset={8}
				initialFocus={input}
				className="max-h-[min(32rem,70dvh)] w-[min(29rem,calc(100vw-1rem))] gap-0 overflow-hidden rounded-xl bg-popover/95 p-0 shadow-2xl backdrop-blur-md"
			>
				<label className="flex shrink-0 items-center gap-2.5 border-b px-3.5 text-muted-foreground">
					<SearchIcon className="size-4 shrink-0" />
					<input
						ref={input}
						value={query}
						onChange={(ev) => setQuery(ev.target.value)}
						onKeyDown={(ev) => {
							if (ev.key === "Enter" && shown[0]) {
								ev.preventDefault();
								choose(shown[0].id);
							}
							walk(ev);
						}}
						placeholder={search}
						aria-label={search}
						className="h-11 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
					/>
				</label>

				<div className="flex min-h-0 flex-1">
					{railed && (
						<nav
							aria-label="Makers"
							className="flex w-13 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r py-2 [scrollbar-width:none]"
						>
							{[
								...groups.filter((g) => !g.startsWith("byok:")),
								...groups.filter((g) => g.startsWith("byok:")),
							].map((g, i, all) => {
								const own = g.startsWith("byok:");
								// Our makers first; a gap and a line; then the user's own keys.
								const first =
									own && (i === 0 || !all[i - 1].startsWith("byok:"));
								const name = own ? g.slice(5) : g;
								const item = railItem(
									g,
									<>
										<ProviderLogo provider={name} />
										{own && (
											<KeyRoundIcon className="absolute right-1 bottom-1 size-2.5 text-muted-foreground" />
										)}
									</>,
									own ? `${name} (your key)` : name,
								);
								return first && i > 0 ? (
									<Fragment key={g}>
										<span
											aria-hidden
											className="my-2 h-px w-7 shrink-0 bg-border"
										/>
										{item}
									</Fragment>
								) : (
									item
								);
							})}
						</nav>
					)}

					<div
						key={group ?? "all"}
						className="min-w-0 flex-1 scroll-fade-y scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent overflow-y-auto overscroll-contain p-1.5"
					>
						{shown.length === 0 && (
							<p className="px-3 py-10 text-center text-sm text-muted-foreground">
								{rows.length
									? `Nothing matches “${query}”.`
									: "Loading models…"}
							</p>
						)}
						{shown.map((r) => {
							const on = r.id === value;
							return (
								<button
									key={r.id}
									type="button"
									data-model
									aria-pressed={on}
									onClick={() => choose(r.id)}
									onKeyDown={walk}
									className={cn(
										"group/row flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left outline-none transition-colors focus-visible:bg-foreground/5",
										on ? "bg-foreground/[0.07]" : "hover:bg-foreground/5",
									)}
								>
									<span className="grid size-5 shrink-0 place-items-center [&_img]:size-4">
										<ProviderLogo provider={r.logo} />
									</span>
									<span className="min-w-0 flex-1">
										<span className="flex items-center gap-1.5">
											<span
												className={cn(
													"truncate text-sm font-semibold",
													!on && "text-foreground/90",
												)}
											>
												{r.name}
											</span>
											{r.cost && (
												<span className="shrink-0 text-[11px] font-medium text-emerald-400/80">
													{r.cost}
												</span>
											)}
											{on && (
												<span
													aria-hidden
													className="size-1.5 shrink-0 rounded-full bg-primary"
												/>
											)}
										</span>
										{r.note && (
											<span className="block truncate text-xs text-muted-foreground">
												{r.note}
											</span>
										)}
									</span>
									<span className="flex shrink-0 gap-1">
										{r.caps.map((c) => {
											const C = CAPS[c];
											return (
												<span
													key={c}
													title={C.label}
													className={cn(
														"grid size-6 place-items-center rounded-md",
														C.tint,
													)}
												>
													<C.icon className="size-3.5" />
													<span className="sr-only">{C.label}</span>
												</span>
											);
										})}
									</span>
								</button>
							);
						})}
					</div>
				</div>
				{footer?.(() => setOpen(false))}
			</PopoverContent>
		</Popover>
	);
}

export function ModelStudio({
	model,
	effort,
	onModel,
	onEffort,
	vision,
	onVision,
	image,
	onImage,
	video,
	onVideo,
}: {
	model: string;
	effort: string | undefined;
	onModel: (v: string) => void;
	onEffort: (v: Effort) => void;
	vision: string;
	onVision: (v: string) => void;
	image: string;
	onImage: (v: string) => void;
	video: string;
	onVideo: (v: string) => void;
}) {
	const own = useOwnModels();
	const media = useOwnMedia();
	const chatAll = [...models, ...own];
	const m = chatAll.find((x) => x.id === model) ?? models[0];
	const e = m.efforts.find((x) => x === effort) ?? m.defaultEffort;
	const textOnly = m.vision === false;
	const [images, setImages] = useState<ImageModel[]>([]);
	useEffect(() => {
		void getImageModels().then(setImages);
	}, []);

	const chatRows: Row[] = chatAll.map((x) => ({
		id: x.id,
		name: x.name,
		note: x.description,
		group: x.id.startsWith("byok:") ? `byok:${x.via}` : x.provider,
		logo: x.provider,
		cost: tier(x),
		caps: [
			...(x.vision === false ? [] : (["vision"] as const)),
			...(x.efforts.length ? (["reasoning"] as const) : []),
		],
	}));
	const visionRows: Row[] = visionModels
		.map((x) => ({
			id: x.id,
			name: x.name,
			note: "Reads images for a text-only chat model",
			group: labOf(x.id),
			logo: labOf(x.id),
			cost: x.id.endsWith(":free") ? "Free" : "$",
			caps: ["vision"] as Cap[],
		}))
		.concat(
			// The user's own chat models that read images.
			own
				.filter((x) => x.vision !== false)
				.map((x) => ({
					id: x.id,
					name: x.name,
					note: "Reads images, on your key",
					group: `byok:${x.via}`,
					logo: x.provider,
					cost: "Your key",
					caps: ["vision"],
				})),
		);
	const imageRows: Row[] = images.map((x) => ({
		id: x.id,
		name: x.name,
		note: x.id,
		group: x.lab,
		logo: labOf(x.id),
		caps: x.edit ? (["edits"] as Cap[]) : [],
	}));
	const ownRow = (x: { id: string; name: string; provider: string }) => ({
		id: x.id,
		name: x.name,
		note: "Runs on your key",
		group: `byok:${x.provider}`,
		logo: labOf(x.id.slice(5)),
		cost: "Your key",
		caps: [] as Cap[],
	});
	imageRows.push(
		...media.image.map(ownRow),
		// An OpenRouter key runs any OpenRouter image model.
		...(media.liveImage
			? images.map((x) => ({
					...ownRow({
						id: `byok:openrouter/${x.id}`,
						name: x.name,
						provider: media.liveImage ?? "",
					}),
					logo: labOf(x.id),
					caps: x.edit ? (["edits"] as Cap[]) : [],
				}))
			: []),
	);
	const videoRows: Row[] = mediaModels.video
		.map((x) => ({
			id: x.id,
			name: x.name,
			note: `$${x.price["480p"]}/s at 480p · $${x.price["1080p"]}/s at 1080p`,
			group: labOf(x.id),
			logo: labOf(x.id),
			caps: [] as Cap[],
		}))
		.concat(media.video.map(ownRow));
	const nameIn = (rows: Row[], id: string) =>
		rows.find((r) => r.id === id)?.name ?? id.split("/").pop() ?? "";
	const logoIn = (rows: Row[], id: string) => {
		const r = rows.find((x) => x.id === id);
		return r ? <ProviderLogo provider={r.logo} /> : null;
	};
	const label = (text: string, width = "@[30rem]:inline-block") => (
		<>
			<span className={cn("hidden w-16 truncate text-left", width)}>
				{text}
			</span>
			<ChevronDownIcon className="hidden @[30rem]:block" />
		</>
	);

	return (
		<>
			<Picker
				rows={chatRows}
				value={m.id}
				onChange={onModel}
				label={`Model: ${m.name}${e ? `, reasoning: ${effortNames[e]}` : ""}`}
				search="Search models"
				trigger={
					<>
						<ProviderLogo provider={m.provider} />
						<span className="min-w-0 truncate text-left @[30rem]:w-16">
							{m.name}
						</span>
						{m.price[0] + m.price[1] === 0 && (
							<span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
								Free
							</span>
						)}
						{e && (
							<span className="hidden text-muted-foreground @[34rem]:inline">
								{effortNames[e]}
							</span>
						)}
						<ChevronDownIcon className="hidden @[30rem]:block" />
					</>
				}
				footer={(close) =>
					m.efforts.length > 0 && (
						<div className="flex shrink-0 items-center gap-3 border-t px-3.5 py-2.5">
							<span className="shrink-0 text-xs text-muted-foreground">
								Reasoning
							</span>
							<ToggleGroup
								aria-label={`Reasoning for ${m.name}`}
								size="sm"
								spacing={0}
								value={e ? [e] : []}
								onValueChange={(v) => {
									if (v[0]) onEffort(v[0] as Effort);
									close();
								}}
								className="w-full rounded-lg bg-foreground/5 p-0.5"
							>
								{m.efforts.map((x) => (
									<ToggleGroupItem
										key={x}
										value={x}
										title={x === m.defaultEffort ? "Default" : undefined}
										className="h-6 flex-1 rounded-md px-1.5 text-xs data-[pressed]:bg-background data-[pressed]:shadow-xs"
									>
										{effortNames[x]}
									</ToggleGroupItem>
								))}
							</ToggleGroup>
						</div>
					)
				}
			/>
			{textOnly && (
				<Picker
					rows={visionRows}
					value={vision}
					onChange={onVision}
					label={`Vision model: ${nameIn(visionRows, vision)}`}
					search="Search vision models"
					trigger={
						<>
							<EyeIcon className="size-3.5" />
							{label(nameIn(visionRows, vision), "@[34rem]:inline-block")}
						</>
					}
				/>
			)}
			<Picker
				rows={imageRows}
				value={image}
				onChange={onImage}
				label={`Image model: ${nameIn(imageRows, image)}`}
				search="Search image models"
				trigger={
					<>
						{logoIn(imageRows, image) ?? <ImageIcon />}
						{label(nameIn(imageRows, image))}
					</>
				}
			/>
			<Picker
				rows={videoRows}
				value={video}
				onChange={onVideo}
				label={`Video model: ${nameIn(videoRows, video)}`}
				search="Search video models"
				trigger={
					<>
						{logoIn(videoRows, video)}
						{label(nameIn(videoRows, video))}
					</>
				}
			/>
		</>
	);
}
