import {
	BrainIcon,
	BriefcaseBusinessIcon,
	ClipboardListIcon,
	CpuIcon,
	CreditCardIcon,
	FilesIcon,
	GaugeIcon,
	LayoutGridIcon,
	MailIcon,
	PlugIcon,
	SendIcon,
	SparklesIcon,
	UserIcon,
} from "lucide-react";

// The Settings menu; an id is also its address (/dh/settings/<id>). Add a section here and a case in
// settings-dialog.tsx.
export const GROUPS = [
	{
		label: "You",
		items: [
			{ id: "account", label: "Account", icon: UserIcon },
			{ id: "plan", label: "Plan & usage", icon: CreditCardIcon },
		],
	},
	{
		label: "Assistant",
		items: [
			{ id: "business", label: "Your business", icon: BriefcaseBusinessIcon },
			{ id: "records", label: "Records", icon: ClipboardListIcon },
			{ id: "memory", label: "Memory", icon: BrainIcon },
			{ id: "files", label: "Upload files", icon: FilesIcon },
			{ id: "apps", label: "Connected apps", icon: LayoutGridIcon },
			{ id: "messaging", label: "Messaging", icon: SendIcon },
			{ id: "monitor", label: "Resource monitor", icon: GaugeIcon },
			{ id: "skills", label: "Skills", icon: SparklesIcon },
			{ id: "mcp", label: "Custom connectors", icon: PlugIcon },
			{ id: "providers", label: "Model providers", icon: CpuIcon },
		],
	},
	{
		label: "Help",
		items: [{ id: "contact", label: "Contact us", icon: MailIcon }],
	},
] as const;
export type Section = (typeof GROUPS)[number]["items"][number]["id"];

export const sectionOf = (id?: string): Section =>
	GROUPS.flatMap((g) => g.items.map((s) => s.id)).find((s) => s === id) ??
	"account";
