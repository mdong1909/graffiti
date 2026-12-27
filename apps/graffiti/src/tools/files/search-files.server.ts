import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";

import { getShownStatus } from "./file-status";
import { findFilesWithWords } from "./find-files-with-words.server";
import { findSearchedFiles } from "./find-searched-files.server";
import { matchesWords, splitWords } from "./matches-words";
import { formatFilePath } from "./paths";
import { rankFiles } from "./rank-files";
import { checkFilesPermission } from "./require-files-team.server";
import type { FoundFile } from "./search-results";
import { FILE_SEARCH_LIMIT } from "./search-results";

type SearchFilesOptions = {
  /** The person's, or null when they belong to no estate. */
  membership: (MemberAccess & { estateId: number }) | null;
  /** Every word has to be somewhere in the file's details, its signers or its pages. */
  words: string;
  now: Date;
};

/** The files of the person's estate that match, the best match first. Nothing in the trash. */
export const searchFiles = async ({
  membership,
  words,
  now,
}: SearchFilesOptions): Promise<{ total: number; files: Array<FoundFile>; ids: Array<string> }> => {
  const { estateId } = checkFilesPermission(membership, "files.view");

  const files = await findSearchedFiles(estateId);
  const inside = await findFilesWithWords(estateId, splitWords(words).slice(0, MAX_WORDS_INSIDE));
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

// Each is a part of its own in the query.
const MAX_WORDS_INSIDE = 10;
