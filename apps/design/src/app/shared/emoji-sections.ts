import { z } from "zod";

/**
 * Emojibase's emoji split into the picker's sections, one small file per group, so the picker
 * loads the section in view rather than every emoji at once. Built at build time by
 * `scripts/emojibase-plugin.ts` and read by the picker; plain data, safe anywhere.
 */

/** Emojibase's groups the picker shows, in its order. Group 2 is skin-tone swatches, left out. */
export const EMOJI_GROUPS = [0, 1, 3, 4, 5, 6, 7, 8, 9] as const;

export type EmojiGroup = (typeof EMOJI_GROUPS)[number];

/**
 * One emoji as a section file holds it: the character, its name, the Emoji version it arrived
 * in (the picker hides versions the browser can't draw), its tags for search, and its five skin
 * tones, light to dark, when it has them.
 */
export type EmojiEntry =
  | [emoji: string, label: string, version: number, tags: string]
  | [emoji: string, label: string, version: number, tags: string, skins: Array<string>];

export const emojiSectionSchema = z.array(
  z.union([
    z.tuple([z.string(), z.string(), z.number(), z.string()]),
    z.tuple([z.string(), z.string(), z.number(), z.string(), z.array(z.string())]),
  ]),
);

/** A section's file, under `EMOJIBASE_PATH`. */
export function emojiSectionFile(group: EmojiGroup): string {
  return `en/sections/${group}.json`;
}

/**
 * GitHub's and Slack's shortcodes, merged, as `[emoji, ...names]`, under `EMOJIBASE_PATH`: the
 * names `:fire:` and `:+1:` go by in Markdown and the colon menu.
 */
export const EMOJI_SHORTCODES_FILE = "en/shortcodes.json";

export const emojiShortcodesSchema = z.array(z.array(z.string()).min(2));

/** What the build reads of Emojibase's `data.json`. */
export const emojibaseDataSchema = z.array(
  z.object({
    emoji: z.string(),
    label: z.string(),
    group: z.number().optional(),
    version: z.number(),
    tags: z.array(z.string()).optional(),
    skins: z
      .array(
        z.object({
          emoji: z.string(),
          tone: z.union([z.number(), z.array(z.number())]).optional(),
        }),
      )
      .optional(),
  }),
);

type EmojibaseEmoji = z.infer<typeof emojibaseDataSchema>[number];

/** Each section's emoji, from Emojibase's `data.json`. */
export function emojiSections(
  data: ReadonlyArray<EmojibaseEmoji>,
): ReadonlyMap<number, Array<EmojiEntry>> {
  const sections = new Map<number, Array<EmojiEntry>>(EMOJI_GROUPS.map((group) => [group, []]));
  for (const emoji of data) {
    const section = sections.get(emoji.group ?? -1);
    if (!section) {
      continue;
    }
    const tags = (emoji.tags ?? []).join(" ");
    const skins = (emoji.skins ?? [])
      .filter((skin) => typeof skin.tone === "number")
      .map((skin) => skin.emoji);
    section.push(
      skins.length === 5
        ? [emoji.emoji, emoji.label, emoji.version, tags, skins]
        : [emoji.emoji, emoji.label, emoji.version, tags],
    );
  }
  return sections;
}

/** GitHub's and Slack's lists merged by emoji, GitHub's names first, each name once. */
export const emojibaseShortcodesSchema = z.record(
  z.string(),
  z.union([z.string(), z.array(z.string())]),
);

export function emojiShortcodes(
  lists: ReadonlyArray<z.infer<typeof emojibaseShortcodesSchema>>,
): Array<Array<string>> {
  const byHexcode = new Map<string, Set<string>>();
  for (const list of lists) {
    for (const [hexcode, value] of Object.entries(list)) {
      const names = byHexcode.get(hexcode) ?? new Set();
      for (const name of typeof value === "string" ? [value] : value) {
        names.add(name.toLowerCase());
      }
      byHexcode.set(hexcode, names);
    }
  }
  return [...byHexcode].map(([hexcode, names]) => [emojiFromHexcode(hexcode), ...names]);
}

/** `1F44D-1F3FB` → 👍🏻. */
export function emojiFromHexcode(hexcode: string): string {
  return String.fromCodePoint(...hexcode.split("-").map((part) => Number.parseInt(part, 16)));
}
