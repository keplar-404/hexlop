import { AVATAR_REF } from "@repo/shared/avatar";
import { z } from "zod";
import { webUrl } from "./auth";

export const instructions = z.string().trim().max(4000).optional();
export const MAX_CHATS = 500;
export const avatar = z.string().regex(AVATAR_REF).nullable().optional();

export const eveUrl = process.env.EVE_URL ?? webUrl;
