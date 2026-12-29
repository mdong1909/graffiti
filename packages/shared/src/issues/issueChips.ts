import { splitIssueReferences } from "./issueReferences.ts";
import type { ReferredIssue } from "./issueReferences.ts";

/*
 * A text field can only hold characters, so while someone types, a chip is the issue's number and title as text,
 * with a tint drawn over it. What's saved is only `#42`. Its spaces don't break, which keeps it on one line and tells
 * it from the same words typed by hand.
 */

const MAX_TITLE = 32;
const CHARACTERS = new Intl.Segmenter("en", { granularity: "grapheme" });

/** The start of a title, for where a long one would take over the sentence. */
export const cutTitle = (title: string) => {
  const characters = Array.from(
    CHARACTERS.segment(title.trim().replaceAll(/\s+/g, " ")),
    ({ segment }) => segment,
  );

  return characters.length > MAX_TITLE
    ? `${characters
        .slice(0, MAX_TITLE - 1)
        .join("")
        .trimEnd()}…`
    : characters.join("");
};

/** An issue's chip as it's written in a field. */
export const toChipText = ({ number, title }: Pick<ReferredIssue, "number" | "title">) =>
  `#${number} ${cutTitle(title)}`.trimEnd().replaceAll(" ", "\u00A0");

type Range = {
  start: number;
  end: number;
};

/** Where the chips are in a field's text. */
export const findChips = (text: string, issues: ReadonlyArray<ReferredIssue>): Array<Range> =>
  issues
    .flatMap((issue) => {
      const chip = toChipText(issue);

      return chip.includes("\u00A0")
        ? findAll(text, chip).map((start) => ({
            start,
            end: start + chip.length,
          }))
        : [];
    })
    .toSorted((a, b) => a.start - b.start)
    // A title can name another issue, whose chip would be inside this one.
    .filter(
      (chip, _index, all) =>
        !all.some((other) => other.start < chip.start && other.end > chip.start),
    );

const findAll = (text: string, words: string) => {
  const found: Array<number> = [];

  for (let at = text.indexOf(words); at !== -1; at = text.indexOf(words, at + words.length)) {
    found.push(at);
  }

  return found;
};

/** What a field's text saves: each chip as its number alone. */
export const saveChips = (text: string, issues: ReadonlyArray<ReferredIssue>) =>
  findChips(text, issues).reduceRight(
    (saved, { start, end }) =>
      saved.slice(0, start) + saved.slice(start, end).split("\u00A0")[0] + saved.slice(end),
    text,
  );

type FieldText = {
  text: string;
  /** Null when nobody is typing in it. */
  caret: number | null;
};

/** The field's text with a chip for each number in it, but not for one still being typed. */
export const drawChips = (
  { text, caret }: FieldText,
  issues: ReadonlyArray<ReferredIssue>,
): FieldText => {
  const chips = findChips(text, issues);
  let at = 0;
  let drawn = "";
  let moved = caret;

  for (const part of splitIssueReferences(text)) {
    const start = at;
    const end = start + part.text.length;
    const issue = issues.find(({ number }) => number === part.number);
    const isDrawn = chips.some((chip) => start >= chip.start && start < chip.end);

    at = end;

    // It may still become #42, or a unit, an amount or a version: #4-03, #4,000, #4.5.
    const isTyping = caret !== null && /^[-‐‑–/.,]?$/.test(text.slice(end, Math.max(caret, end)));

    if (!issue || isDrawn || (isTyping && caret >= end)) {
      drawn += part.text;
      continue;
    }

    const chip = toChipText(issue);

    drawn += chip;

    if (caret !== null && moved !== null && caret > start) {
      moved += chip.length - part.text.length;
    }
  }

  return {
    text: drawn,
    caret: moved,
  };
};

/**
 * The field's text after an edit from `before`, where a chip that lost part of itself goes whole, and a word typed
 * against one gets a space, since a number that touches a word names no issue.
 */
export const editAroundChips = (
  before: string,
  { text, caret }: { text: string; caret: number },
  issues: ReadonlyArray<ReferredIssue>,
  /** What was selected before it. */
  selected: Range | null = null,
): { text: string; caret: number } => {
  // An edit ends at the caret, so what follows it is as it was.
  const removedTo = Math.max(before.length - (text.length - caret), 0);
  // Typing over a chip can start as the chip does, which the text alone can't tell from deleting only its end.
  const isTypedOver =
    selected !== null &&
    selected.start < selected.end &&
    selected.start <= caret &&
    selected.end === removedTo &&
    text.startsWith(before.slice(0, selected.start));
  let from = isTypedOver ? selected.start : 0;

  while (!isTypedOver && from < Math.min(removedTo, caret) && before[from] === text[from]) {
    from += 1;
  }

  const chips = findChips(before, issues);
  const cut = chips.filter(({ start, end }) => start < removedTo && end > from);
  const start = Math.min(from, ...cut.map((chip) => chip.start));
  const end = Math.max(removedTo, ...cut.map((chip) => chip.end));
  const typed = text.slice(from, caret);
  const words = before.slice(0, start) + typed;
  // The space put before a chip is there already when someone types their own.
  const isSpaced =
    typed === " " && before[end] === " " && chips.some((chip) => chip.start === end + 1);

  return spaceChips(
    {
      text: words + before.slice(isSpaced ? end + 1 : end),
      caret: words.length,
    },
    issues,
  );
};

// What stops `#42` from naming an issue when it touches it, as in `issueReferences.ts`.
const TOUCHES_BEFORE = /[\p{L}\p{N}_#&/]$/u;
const TOUCHES_AFTER = /^(?:[\p{L}\p{N}_]|[-‐‑–/.,]\d)/u;

/** The text with a space wherever a chip's number would otherwise name no issue once it's saved. */
const spaceChips = (
  { text, caret }: { text: string; caret: number },
  issues: ReadonlyArray<ReferredIssue>,
) => {
  const chips = findChips(text, issues);

  const gaps = chips.flatMap(({ start, end }, index) => [
    ...(chips[index - 1]?.end === start || TOUCHES_BEFORE.test(text.slice(0, start))
      ? [start]
      : []),
    ...(TOUCHES_AFTER.test(text.slice(end)) ? [end] : []),
  ]);

  return {
    text: gaps.reduceRight((spaced, gap) => `${spaced.slice(0, gap)} ${spaced.slice(gap)}`, text),
    caret: caret + gaps.filter((gap) => gap < caret).length,
  };
};

/** Where the caret goes when it would be inside a chip: past it when it came from one side, or else the nearer side. */
export const stepOverChip = (caret: number, from: number | null, chips: ReadonlyArray<Range>) => {
  const chip = chips.find(({ start, end }) => caret > start && caret < end);

  if (!chip) {
    return caret;
  }

  if (from === chip.start) {
    return chip.end;
  }

  if (from === chip.end) {
    return chip.start;
  }

  return caret - chip.start < chip.end - caret ? chip.start : chip.end;
};
