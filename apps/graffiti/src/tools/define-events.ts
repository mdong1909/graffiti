import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import type { z } from "zod";

/** How an event reads. */
type EventText = {
  /** With `LINE_ACTOR` and `LINE_TARGET` where who did it and what it was done to go. */
  sentence: string;
  /** What someone typed, such as a reason. Kept out of the sentence, so it can't pass for one of its placeholders. */
  detail?: string | null;
};

type EventOptions = {
  /**
   * What several are called, for what often happens to many things at once: everything one person did it to in a day
   * is then one post on home, "uploaded 5 files".
   */
  album?: string;
  /** False for what only the thing's own history says. The people it involves are still told in the bell. */
  isPosted?: boolean;
};

type EventData = {
  /** What the thing was called at that moment. */
  title: string;
};

/**
 * One kind of event: the data stored with it, and how it reads. `read` gives null for stored data that doesn't fit.
 */
export const defineEvent = <Schema extends z.ZodType<EventData>>(
  data: Schema,
  write: (data: z.infer<Schema>) => EventText,
  { album, isPosted = true }: EventOptions = {},
) => ({
  data,
  album: album ?? null,
  isPosted,
  read: (stored: unknown) => {
    const parsed = data.safeParse(stored);

    if (!parsed.success) {
      return null;
    }

    const { sentence, detail = null } = write(parsed.data);

    return {
      title: parsed.data.title,
      sentence,
      detail,
    };
  },
});

type ToolEvents = {
  /** What someone must hold to see them. */
  permission: Permission;
  /** What every one of them is about. */
  thingType: string;
  /** By name: the tool, then what happened. */
  kinds: Readonly<Record<`${string}.${string}`, ReturnType<typeof defineEvent>>>;
};

/** Type-checks what a tool reports in `src/tools/<tool>/events.ts`. */
export const defineToolEvents = <const Events extends ToolEvents>(events: Events) => events;
