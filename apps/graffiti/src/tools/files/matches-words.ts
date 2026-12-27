import { matchesTags, requestedTags, tagTerms } from "@graffiti/shared/tags/vocabulary.ts";
import type { TagTerm } from "@graffiti/shared/tags/vocabulary.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";

import { getStatusWords } from "./file-status";
import type { SearchedFile } from "./views";

/**
 * Every word typed is somewhere in what the app shows about the file, its signers included, or in the file itself:
 * `isInside` says which words are.
 */
export const matchesWords = (
  file: SearchedFile & { tags?: ReadonlyArray<TagTerm> },
  words: string,
  isInside: (word: string) => boolean = () => false,
) => {
  const tags = file.tags ?? file.categories.map((name) => ({ name }));
  const requested = requestedTags(words);
  if (requested.length) {
    return matchesTags(tags, requested);
  }
  const typed = splitWords(words);
  const days = typed.some(isMaybeOfDay)
    ? [file.addedOn, file.signedOn].filter((day) => day !== null)
    : [];

  const text = [
    file.name,
    file.description,
    file.vendor,
    ...tags.flatMap(tagTerms),
    ...getStatusWords(file),
    file.addedBy,
    ...days,
    ...days.map(formatDay),
    ...file.signers,
  ]
    .join(" ")
    .toLowerCase();

  return typed.every((word) => text.includes(word) || isInside(word));
};

/** It could be in "2027-01-05" or "Jan 5, 2027". Writing days is most of a search's work, so other words skip it. */
const isMaybeOfDay = (word: string) => /^(?:[\d,-]*|[a-z]{1,3})$/.test(word);

export const splitWords = (words: string) => [...new Set(words.trim().toLowerCase().split(/\s+/))];
