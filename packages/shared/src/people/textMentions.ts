import { foldText } from "../search/rank.ts";

/** Anyone plain text can name. */
type Named = {
  name: string;
};

type TextPart<P> = {
  text: string;
  /** Who it names, or nobody for the words around a mention. More than one when they share a name. */
  people: ReadonlyArray<P>;
};

/** Plain text cut where it names one of `people` as `@` and their whole name: "Ask @Casey Example". */
export const splitMentions = <P extends Named>(
  text: string,
  people: ReadonlyArray<P>,
): Array<TextPart<P>> => {
  const names = [...new Set(people.map(({ name }) => name))].filter((name) => name.trim() !== "");

  if (names.length === 0 || !text.includes("@")) {
    return [{ text, people: [] }];
  }

  // The longest first, so "@Casey Example" isn't read as someone called only Casey.
  const oneOf = names
    .toSorted((a, b) => b.length - a.length)
    .map((name) => name.replaceAll(/[\\^$.*+?()[\]{}|/]/g, String.raw`\$&`))
    .join("|");

  // Not inside an email address, and not the start of a longer name.
  const mention = new RegExp(`(?<![\\p{L}\\p{N}_.])(@(?:${oneOf}))(?![\\p{L}\\p{N}_])`, "giu");

  return text
    .split(mention)
    .map((part, index) => ({
      text: part,
      // `split` puts what the group caught at every odd place.
      people:
        index % 2 === 1
          ? people.filter(({ name }) => name.toLowerCase() === part.slice(1).toLowerCase())
          : [],
    }))
    .filter((part) => part.text !== "");
};

type TypedMention = {
  /** Where its `@` is. */
  start: number;
  /** Where the caret is. */
  end: number;
  /** What's typed after the `@`. */
  query: string;
};

/** The mention being typed at the caret, or null when it isn't in one or has finished it. */
export const findTypedMention = (
  text: string,
  caret: number,
  people: ReadonlyArray<Named>,
): TypedMention | null => {
  const query = /(?<![\p{L}\p{N}_.])@((?!\s)[^@\n]{0,80})$/u.exec(text.slice(0, caret))?.[1];

  if (query === undefined) {
    return null;
  }

  const isFinished =
    /\s$/.test(query) && people.some(({ name }) => foldText(name) === foldText(query.trim()));

  return isFinished
    ? null
    : {
        start: caret - query.length - 1,
        end: caret,
        query,
      };
};

/** Puts the whole mention, such as `@Casey Example` or `#42`, where it was being typed, with the caret after it. */
export const completeMention = (
  text: string,
  { start, end }: Pick<TypedMention, "start" | "end">,
  mention: string,
) => {
  const before = `${text.slice(0, start)}${mention} `;

  return {
    text: before + text.slice(end).replace(/^ /, ""),
    caret: before.length,
  };
};
