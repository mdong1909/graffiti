import { z } from "zod";

/**
 * What an emoji's hover card says about its names, worked out from the name the text wrote and
 * what Graffiti knows about the emoji it belongs to.
 */
export type EmojiCardNames = {
  /** The name the text wrote, when it's one the emoji was renamed from. */
  renamedFrom: string | null;
  /** Its other names, the one `renamedFrom` names left out. */
  aliases: Array<string>;
};

export function emojiCardNames({
  written,
  name,
  aliases,
  renamedFrom,
}: {
  /** The name the text used, which may be an alias. */
  written: string;
  /** The emoji's current name. */
  name: string;
  aliases: ReadonlyArray<string>;
  /** Names it had before a rename, once known; an alias added alongside isn't one. */
  renamedFrom: ReadonlyArray<string>;
}): EmojiCardNames {
  const renamed = written !== name && renamedFrom.includes(written) ? written : null;
  return {
    renamedFrom: renamed,
    aliases: aliases.filter((alias) => alias !== renamed),
  };
}

/** The names an emoji had before each rename, oldest rename last, from its renamed events. */
export function formerNames(events: ReadonlyArray<{ kind: string; data: unknown }>): Array<string> {
  const names: Array<string> = [];
  for (const event of events) {
    const from = renamedFromData(event);
    if (from && !names.includes(from)) {
      names.push(from);
    }
  }
  return names;
}

/** The part of an `emoji.renamed` event's data a card needs. */
const renamedData = z.object({ from: z.string() });

function renamedFromData({ kind, data }: { kind: string; data: unknown }): string | null {
  if (kind !== "emoji.renamed") {
    return null;
  }
  const parsed = renamedData.safeParse(data);
  return parsed.success ? parsed.data.from : null;
}
