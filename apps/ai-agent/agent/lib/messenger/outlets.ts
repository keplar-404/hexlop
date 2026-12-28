import type { Link } from "@repo/shared/messengers";
import { slackOutlet, type Where } from "../slack/outlet";
import { telegramOutlet } from "../telegram/outlet";
import type { Outlet } from "./outlet";

export const outletOf = (link: Link, where?: Where): Outlet =>
	link.provider === "slack" ? slackOutlet(link, where) : telegramOutlet(link);
