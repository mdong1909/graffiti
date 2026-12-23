import type { EmojiEntry } from "../../shared/emoji-sections.ts";

/**
 * One emoji of each Emoji version, which says whether the system has that version: drawn without
 * color, it's an empty box. Each is a face or a person, which every emoji font colors, since a gray
 * one (♀️, 🥽) looks like a box to the check. A new version needs one here.
 */
export const EMOJI_VERSION_SAMPLES: ReadonlyMap<number, string> = new Map([
  [0.6, "😃"],
  [0.7, "😐"],
  [1, "😀"],
  [2, "👩‍❤️‍💋‍👨"],
  [3, "🤣"],
  [4, "👱‍♀️"],
  [5, "🤩"],
  [11, "🥰"],
  [12, "🥱"],
  [12.1, "🧑‍🦰"],
  [13, "🥲"],
  [13.1, "😮‍💨"],
  [14, "🫠"],
  [15, "🫨"],
  [15.1, "🙂‍↔️"],
  [16, "🫩"],
  [17, "🫪"],
  [18, "🫫"],
]);

/** Country flags are judged together, whatever their version, since Windows draws them as letters. */
const FLAG_SAMPLE = "🇪🇺";
export const COUNTRY_FLAG = /^\p{Regional_Indicator}{2}$/u;

/**
 * Says whether the browser draws an emoji, given a way to tell if one comes out in color. It draws
 * one sample for each Emoji version, once, so the answer never depends on which emoji it's asked
 * about first.
 */
export function drawnEmoji(
  drawnInColor: (emoji: string) => boolean,
): (entry: EmojiEntry) => boolean {
  const samples = new Map<string, boolean>();
  return ([emoji, , version]) => {
    const sample = COUNTRY_FLAG.test(emoji) ? FLAG_SAMPLE : EMOJI_VERSION_SAMPLES.get(version);
    if (sample === undefined) {
      return true;
    }
    const drawn = samples.get(sample) ?? drawnInColor(sample);
    samples.set(sample, drawn);
    return drawn;
  };
}
