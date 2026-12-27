import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import {
  tagKey,
  tagTerms,
  requestedTags,
  selectTags,
  resolveTag,
} from "@graffiti/shared/tags/vocabulary.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";

import { findCategories } from "./categories.server";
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
  vocabulary?: Array<{ id: string; name: string; aliases: Array<string> }>;
};

/** The files of the person's estate that match, the best match first. Nothing in the trash. */
export const searchFiles = async ({
  membership,
  words,
  now,
  vocabulary,
}: SearchFilesOptions): Promise<{
  total: number;
  files: Array<FoundFile>;
  ids: Array<string>;
  tags: Array<string>;
  assigned: Map<string, Array<string>>;
}> => {
  const { estateId } = checkFilesPermission(membership, "files.view");

  const keys = requestedTags(words);
  const matches = keys.length
    ? selectTags(vocabulary ?? (await findCategories(estateId)), keys)
    : null;
  const inside = matches
    ? new Map<string, Set<string>>()
    : await findFilesWithWords(estateId, splitWords(words).slice(0, MAX_WORDS_INSIDE));

  const word = splitWords(words)
    .slice(0, MAX_WORDS_INSIDE)
    .sort((a, b) => b.length - a.length)
    .find(
      (value) =>
        value.length >= 4 &&
        !/[0-9]/.test(value) &&
        !["signed", "draft", "pending", "waiting", "rejected", "refused", "cancelled"].some(
          (status) => status.includes(value),
        ),
    );
  const files = await findSearchedFiles(
    estateId,
    vocabulary
      ? {
          selected: keys.map((key) => resolveTag(vocabulary, key)?.id),
          word,
          inside: word ? [...(inside.get(word) ?? [])] : [],
          tags: word
            ? vocabulary.flatMap((tag) =>
                tagTerms(tag).some((term) => term.toLowerCase().includes(word)) ? [tag.id] : [],
              )
            : [],
        }
      : undefined,
  );
  const counts = new Map<string, number>();
  const typed = tagKey(words).replace(/^#/, "");
  for (const file of vocabulary ? [] : files) {
    for (const tag of file.tags) {
      if (tagTerms(tag).some((term) => tagKey(term).includes(typed))) {
        counts.set(tag.name, (counts.get(tag.name) ?? 0) + 1);
      }
    }
  }
  const found = rankFiles(
    files.filter((file) =>
      matches
        ? matches(file.categories)
        : matchesWords(file, words, (word) => inside.get(word)?.has(file.id) ?? false),
    ),
    words,
  );

  return {
    tags: [...counts]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 4)
      .map(([name, count]) => JSON.stringify({ name, count })),
    assigned: new Map(found.map((file) => [file.id, [...file.categories]])),
    total: found.length,
    ids: found.map(({ id }) => id),
    files: found.slice(0, vocabulary ? found.length : FILE_SEARCH_LIMIT).map((file) => ({
      id: file.id,
      name: file.name,
      about: file.description.slice(0, 96) || file.vendor || `Added ${formatDay(file.addedOn)}`,
      isPhoto: file.isPhoto,
      status: getShownStatus(file),
      href: formatFilePath(file.id),
    })),
  };
};

// Each is a part of its own in the query.
const MAX_WORDS_INSIDE = 10;
