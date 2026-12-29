import { foldText, matchTier } from "../search/rank.ts";

/** An issue that text can name by its number. */
export type ReferredIssue = {
  number: number;
  title: string;
  /** Where it opens. */
  href: string;
};

// Not in a web address or a longer word, and not a unit such as #12-03. Nine digits still fit the database's integers.
const REFERENCE = /(?<![\p{L}\p{N}_#&/])(#[1-9]\d{0,8})(?![\p{L}\p{N}_]|[-‐‑–/.,]\d)/gu;

/** Plain text cut where it names an issue by its number: "Same leak as #42". */
export const splitIssueReferences = (
  text: string,
): Array<{
  text: string;
  /** Null for the words around one. */
  number: number | null;
}> =>
  text
    .split(REFERENCE)
    .map((part, index) => ({
      text: part,
      // `split` puts what the group caught at every odd place.
      number: index % 2 === 1 ? Number(part.slice(1)) : null,
    }))
    .filter((part) => part.text !== "");

/** The number of each issue the text names, once. */
export const findIssueNumbers = (text: string) => [
  ...new Set(splitIssueReferences(text).flatMap(({ number }) => number ?? [])),
];

// Without the full stop or bracket after it, which belong to the sentence.
const WEB_ADDRESS = /(?<![\p{L}\p{N}_])https?:\/\/[^\s<>"]*[^\s<>"'.,;:!?()[\]{}]/giu;

/** The text with `#42` in place of each link to one of `issues`. `page` is the address of the page it's read on. */
export const shortenIssueLinks = (
  text: string,
  issues: ReadonlyArray<ReferredIssue>,
  page: string,
) =>
  text.replaceAll(WEB_ADDRESS, (address) => {
    const issue = issues.find(({ href }) => opensSame(address, new URL(href, page)));

    return issue ? `#${issue.number}` : address;
  });

/** Whether `address` opens `target`, whatever else it also says, such as how the list beside it is filtered. */
const opensSame = (address: string, target: URL) => {
  const url = URL.parse(address);

  return (
    url !== null &&
    url.origin === target.origin &&
    url.pathname === target.pathname &&
    [...target.searchParams].every(([name, value]) => url.searchParams.get(name) === value)
  );
};

type TypedReference = {
  /** Where its `#` is. */
  start: number;
  /** Where the caret is. */
  end: number;
  /** What's typed after the `#`: a number, or words of a title. */
  query: string;
};

/** The reference being typed at the caret, or null when it isn't in one or has finished its number. */
export const findTypedReference = (text: string, caret: number): TypedReference | null => {
  const query = /(?<![\p{L}\p{N}_#&/])#((?!\s)[^#@\n]{0,80})$/u.exec(text.slice(0, caret))?.[1];

  return query === undefined || /^\d+\s/.test(query)
    ? null
    : {
        start: caret - query.length - 1,
        end: caret,
        query,
      };
};

const MAX_CHOICES = 8;

/** The issues that `query` can mean, the best first: the number itself, then ones that start with it, then titles. */
export const rankIssues = <I extends { number: number; title: string }>(
  query: string,
  issues: ReadonlyArray<I>,
): Array<I> => {
  const typed = foldText(query.trim());

  if (typed === "") {
    return issues.slice(0, MAX_CHOICES);
  }

  const rank = ({ number, title }: I) => {
    if (String(number) === typed) {
      return -2;
    }

    return String(number).startsWith(typed) ? -1 : matchTier(title, typed);
  };

  return issues
    .flatMap((issue) => {
      const place = rank(issue);

      return place < NO_MATCH ? { issue, place } : [];
    })
    .toSorted((a, b) => a.place - b.place)
    .slice(0, MAX_CHOICES)
    .map(({ issue }) => issue);
};

// `matchTier`'s last, for a title without the words.
const NO_MATCH = 6;
