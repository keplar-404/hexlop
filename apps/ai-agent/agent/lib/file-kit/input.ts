import { z } from "zod";

// What the three file tools take the same way.
export const fileInput = z
	.string()
	.min(1)
	.max(4096)
	.regex(/^[^\n\r\0]+$/)
	.describe("An attached or made file's id, or a path on your computer");

export const giveInput = z
	.boolean()
	.describe(
		"true: the user gets the files as download cards. false: they stay on your computer, for you alone",
	);

export const passwordInput = z
	.string()
	.min(1)
	.max(200)
	.regex(/^[^\n\r\0]+$/)
	.optional()
	.describe("Of a locked PDF, only as the user gave it");
