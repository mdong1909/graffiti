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
  /** Only things with the same `batchId` in their data share that post, instead of a day's. One without it is alone. */
  isBatched?: boolean;
  /** False for what only the thing's own history says. The people it involves are still told in the bell. */
  isPosted?: boolean;
};

/** For what someone does several times in a row to one thing: on home, one line says it all. */
type Joining<Data> = {
  /** What the kinds that count as the same are called, such as every change of status. Only its own kind without it. */
  series?: string;
  /** A field of the data. Only those that hold the same in it become one line, such as whether vendors may read it. */
  alike?: string;
  /** What the one line then says. Left out when the last says enough. */
  join?: (earlier: Data, later: Data) => Data;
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
  {
    album,
    isBatched = false,
    isPosted = true,
    joining,
  }: EventOptions & { joining?: Joining<z.infer<Schema>> } = {},
) => ({
  data,
  joining: joining && {
    series: joining.series ?? null,
    alike: joining.alike ?? null,
    /** Null when the later one speaks for itself, as it does with stored data that doesn't fit. */
    join: (earlier: unknown, later: unknown) => {
      const [before, after] = [data.safeParse(earlier), data.safeParse(later)];

      return before.success && after.success
        ? (joining.join?.(before.data, after.data) ?? null)
        : null;
    },
  },
  album: album ?? null,
  isBatched,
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
  /** What someone must hold to see them, or any one of several. */
  permission: Permission | ReadonlyArray<Permission>;
  /** What every one of them is about. */
  thingType: string;
  /** By name: the tool, then what happened. */
  kinds: Readonly<Record<`${string}.${string}`, ReturnType<typeof defineEvent>>>;
};

/** Type-checks what a tool reports in `src/tools/<tool>/events.ts`. */
export const defineToolEvents = <const Events extends ToolEvents>(events: Events) => events;
