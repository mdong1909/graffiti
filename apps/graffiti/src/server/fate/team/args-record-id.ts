import type { z } from "zod";

/**
 * The id of a record a root picks by its arguments (a page of a table, a search): the arguments as `schema` parses
 * them, as JSON. The same arguments asked for twice are one record, and loading it by id needs nothing else.
 * `schema` must give the same output when it parses its own output.
 */
export const argsRecordId = (schema: z.ZodType, args: unknown): string | null => {
  const parsed = schema.safeParse(args);

  return parsed.success ? JSON.stringify(parsed.data) : null;
};

/**
 * The arguments an `argsRecordId` id holds, or null for an id that `schema` refuses.
 */
export const parseArgsRecordId = <Schema extends z.ZodType>(
  schema: Schema,
  id: string,
): z.infer<Schema> | null => {
  try {
    const parsed = schema.safeParse(JSON.parse(id));

    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};
