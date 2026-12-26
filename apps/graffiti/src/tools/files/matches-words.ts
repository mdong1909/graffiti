import { formatDay } from "@graffiti/shared/utils/format-day.ts";

import { getStatusWords } from "./file-status";
import type { SearchedFile } from "./views";

/**
 * Every word typed is somewhere in what the app shows about the file, its signers included, or in the file itself:
 * `isInside` says which words are.
 */
export const matchesWords = (
  file: SearchedFile,
  words: string,
  isInside: (word: string) => boolean = () => false,
) => {
  const days = [file.addedOn, file.signedOn, file.startsOn, file.endsOn].filter(
    (day) => day !== null,
  );

  const text = [
    file.name,
    file.description,
    file.vendor,
    ...file.categories,
    ...getStatusWords(file),
    file.addedBy,
    file.datesConfirmedBy,
    file.endedBy,
    ...days,
    ...days.map(formatDay),
    ...file.signers,
  ]
    .join(" ")
    .toLowerCase();

  return splitWords(words).every((word) => text.includes(word) || isInside(word));
};

export const splitWords = (words: string) => [...new Set(words.trim().toLowerCase().split(/\s+/))];
