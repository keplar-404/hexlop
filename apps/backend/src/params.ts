import { zValidator } from "@hono/zod-validator";
import { z } from "zod";

// `:id` must be a uuid; anything else is a plain 404, like an id that isn't yours.
export const uuidParam = zValidator(
	"param",
	z.object({ id: z.uuid() }),
	(result, c) => {
		if (!result.success) return c.json({ error: "Not found" }, 404);
	},
);
