import { z } from "zod";

/**
 * Ids for a paged admin table's records (`AdminUsersPage`, ...): the parsed filters as JSON, so the same page asked
 * for twice is one record, and loading it by id needs nothing else. `schema` should give every filter a default
 * or a `.catch()`, so a bad value in the URL picks a page rather than none.
 */
export const createPageId = <Schema extends z.ZodObject>(schema: Schema) => ({
  fromArgs: (args: unknown): string | null => {
    const parsed = schema.safeParse(args ?? {});

    return parsed.success ? JSON.stringify(parsed.data) : null;
  },
  parse: (id: string): z.infer<Schema> | null => {
    const parsed = schema.safeParse(decodeJson(id));

    return parsed.success ? parsed.data : null;
  },
});

const decodeJson = (value: string) => {
  try {
    return z.json().parse(JSON.parse(value));
  } catch {
    return null;
  }
};
