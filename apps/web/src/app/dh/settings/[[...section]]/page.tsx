import { OpenSettings } from "@/components/settings/open-settings";
import { sectionOf } from "@/components/settings/sections";

// Settings by its address: the empty home with the dialog open over it.
export default async function SettingsPage({
	params,
}: {
	params: Promise<{ section?: string[] }>;
}) {
	return <OpenSettings section={sectionOf((await params).section?.[0])} />;
}
