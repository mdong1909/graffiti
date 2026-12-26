import { formatDay } from "@graffiti/shared/utils/format-day.ts";

import { getShownStatus } from "./file-status";
import { findFilesWithWord } from "./find-files-with-word.server";
import { findSearchedFiles } from "./find-searched-files.server";
import { matchesWords, splitWords } from "./matches-words";
import { formatFilePath } from "./paths";
import { rankFiles } from "./rank-files";
import { requireFilesTeam } from "./require-files-team.server";
import type { FoundFile } from "./search-results";
import { FILE_SEARCH_LIMIT } from "./search-results";

type SearchFilesOptions = {
  userId: number;
  /** Every word has to be somewhere in the file's details, its signers or its pages. */
  words: string;
  now: Date;
};

/** The files of the person's estate that match, the best match first. Nothing in the trash. */
export const searchFiles = async ({
  userId,
  words,
  now,
}: SearchFilesOptions): Promise<{ total: number; files: Array<FoundFile>; ids: Array<string> }> => {
  const teamId = await requireFilesTeam(userId, "files.view");

  const files = await findSearchedFiles(teamId, userId, now);
  const inside = new Map(
    await Promise.all(
      splitWords(words)
        .slice(0, MAX_WORDS_INSIDE)
        .map(async (word) => [word, await findFilesWithWord(teamId, word)] as const),
    ),
  );
  const found = rankFiles(
    files.filter((file) =>
      matchesWords(file, words, (word) => inside.get(word)?.has(file.id) ?? false),
    ),
    words,
  );

  return {
    total: found.length,
    ids: found.map(({ id }) => id),
    files: found.slice(0, FILE_SEARCH_LIMIT).map((file) => ({
      id: file.id,
      name: file.name,
      about: file.vendor ?? `Added ${formatDay(file.addedOn)}`,
      isPhoto: file.isPhoto,
      status: getShownStatus(file),
      href: formatFilePath(file.id),
    })),
  };
};

// Each is a query of its own.
const MAX_WORDS_INSIDE = 10;
