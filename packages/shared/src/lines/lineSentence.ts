/**
 * A line in an activity list, a bell, or the event log: one translated sentence, with `{actor}`
 * where who did it goes and `{target}` where what it was done to goes, so each language orders
 * them its own way. Write it whole with fbtee, the placeholders as params:
 *
 * ```ts
 * fbs([fbs.param("actor", LINE_ACTOR), " approved ", fbs.param("app", LINE_TARGET)], "…")
 * ```
 *
 * A sentence without `{actor}` stands alone ("An admin hid your emoji {target}"). `LineSentence`
 * (`@graffiti/ui/lines/LineSentence`) draws one with a name and a reference dropped in; `lineText`
 * writes it out as plain text.
 */
export const LINE_ACTOR = "{actor}";
export const LINE_TARGET = "{target}";

/** A piece of a line's sentence: its own words, or where who or what goes. */
export type LineSegment = { text: string } | { slot: "actor" | "target" };

const PLACEHOLDER = /\{(actor|target)\}/g;

/** The sentence as its words and placeholders, in order, leaving out empty words. */
export function lineSegments(sentence: string): Array<LineSegment> {
  const segments: Array<LineSegment> = [];
  let last = 0;
  for (const match of sentence.matchAll(PLACEHOLDER)) {
    if (match.index > last) {
      segments.push({ text: sentence.slice(last, match.index) });
    }
    segments.push({ slot: match[1] === "actor" ? "actor" : "target" });
    last = match.index + match[0].length;
  }
  if (last < sentence.length) {
    segments.push({ text: sentence.slice(last) });
  }
  return segments;
}

/** Whether the sentence names who did it, rather than standing alone. */
export function lineNamesActor(sentence: string): boolean {
  return sentence.includes(LINE_ACTOR);
}

/** The sentence for where everything was done by one person: "{actor} signed {target}" as "Signed {target}". */
export function withoutActor(sentence: string): string {
  return sentence.replace(/^\{actor\} (.)/u, (_, first: string) => first.toUpperCase());
}

/** The sentence as plain text, with who did it and what it was done to written in. */
export function lineText(
  sentence: string,
  fill: { actor?: string | undefined; target?: string | undefined },
): string {
  return lineSegments(sentence)
    .map((segment) =>
      "text" in segment ? segment.text : segment.slot === "actor" ? fill.actor : fill.target,
    )
    .join("")
    .trim();
}
