import { foldText, matchTier } from "@graffiti/shared/search/rank.ts";

import { matchesWords, splitWords } from "./matches-words";
import type { SearchedFile } from "./views";

/**
 * The files a search found, best match first: every word in the name, then the most of them in the name, then the
 * details before the words inside the PDF. Files that match equally well stay in the order they came.
 */
export const rankFiles = <File extends SearchedFile>(files: ReadonlyArray<File>, words: string) =>
  files
    .map((file) => ({
      file,
      rank: getRank(file, words),
    }))
    .sort((a, b) => compareRanks(a.rank, b.rank))
    .map(({ file }) => file);

/** Lower is better, the first number that differs deciding. */
const getRank = (file: SearchedFile, words: string): ReadonlyArray<number> => {
  const name = foldText(file.name);
  const missing = splitWords(words).filter((word) => !name.includes(foldText(word))).length;

  return [missing, matchTier(file.name, words), matchesWords(file, words) ? 0 : 1];
};

const compareRanks = (a: ReadonlyArray<number>, b: ReadonlyArray<number>) =>
  a.map((value, at) => value - b[at]).find((difference) => difference !== 0) ?? 0;
