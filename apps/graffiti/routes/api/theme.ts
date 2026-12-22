import { defineHandler } from "void";
import { z } from "zod";

import { serializeCookie } from "../../src/server/cookies";

const ZThemeRequestSchema = z.object({
  theme: z.enum(["light", "dark"]).nullable(),
});

export const POST = defineHandler(async (c) => {
  const body = ZThemeRequestSchema.safeParse(await c.req.json().catch(() => null));

  if (!body.success) {
    return c.text("Invalid theme", 400);
  }

  c.header(
    "Set-Cookie",
    serializeCookie("theme", body.data.theme, {
      isSecure: new URL(c.req.url).protocol === "https:",
    }),
  );

  return c.text("OK");
});
