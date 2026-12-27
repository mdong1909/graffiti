import { z } from "zod";

/**
 * Text that must parse as JSON. Pipe it into the schema the parsed value must match.
 */
export const ZJsonTextSchema = z.string().transform((text, ctx) => {
  try {
    return z.json().parse(JSON.parse(text));
  } catch {
    ctx.addIssue({
      code: "custom",
      message: "Expected JSON text",
    });

    return z.NEVER;
  }
});
