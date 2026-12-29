import { hasPermission, SEE_FILES } from "@graffiti/shared/constants/permissions.ts";
import { FiledValueSetBy } from "@graffiti/shared/records/enums.ts";
import {
  tagTerms,
  requestedTags,
  selectTags,
  findRequestedTags,
} from "@graffiti/shared/tags/vocabulary.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";

import type { ActiveMembership } from "../../server/team/get-active-team";
import { findCategories } from "./categories.server";
import { getShownStatus } from "./file-status";
import { findFilesWithWords } from "./find-files-with-words.server";
import { findSearchedFiles } from "./find-searched-files.server";
import { matchesWords, splitWords } from "./matches-words";
import { formatFilePath } from "./paths";
import { rankFiles } from "./rank-files";
import { checkFilesPermission } from "./require-files-team.server";
import type { FoundFile } from "./search-results";

type SearchFilesOptions = {
  /** The person's, or null when they belong to no estate. */
  membership: ActiveMembership | null;
  /** Every word has to be somewhere in the file's details, its signers or its pages. */
  words: string;
  now: Date;
  vocabulary?: Array<{ id: string; name: string; aliases: Array<string> }>;
};

/** The files the person may see that match, the best match first. Nothing in the trash. */
export const searchFiles = async ({
  membership,
  words,
  now,
  vocabulary,
}: SearchFilesOptions): Promise<{
  total: number;
  files: Array<FoundFile>;
  ids: Array<string>;
  assigned: Map<string, Array<string>>;
}> => {
  const member = checkFilesPermission(membership, SEE_FILES);
  const { estateId } = member;

  const keys = requestedTags(words);
  const matches = keys.length
    ? selectTags(vocabulary ?? (await findSearchedTags(member)), keys)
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
    member,
    vocabulary
      ? {
          selected: findRequestedTags(vocabulary, keys).map((tags) => tags.map(({ id }) => id)),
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
  const found = rankFiles(
    files.filter((file) =>
      matches
        ? matches(file.categories)
        : matchesWords(file, words, (word) => inside.get(word)?.has(file.id) ?? false),
    ),
    words,
  );

  return {
    assigned: new Map(found.map((file) => [file.id, [...file.categories]])),
    total: found.length,
    ids: found.map(({ id }) => id),
    files: found.map((file) => ({
      id: file.id,
      name: file.name,
      about:
        (file.descriptionSetBy !== FiledValueSetBy.AI && file.description.slice(0, 96)) ||
        file.vendor ||
        `Added ${formatDay(file.addedOn)}`,
      isPhoto: file.isPhoto,
      status: getShownStatus(file),
      href: formatFilePath(file.id),
    })),
  };
};

/** None for a contractor, whom a tag's name or other names would tell about the rest of the estate. */
const findSearchedTags = async (member: ActiveMembership) =>
  hasPermission(member, "files.view") ? await findCategories(member.estateId) : [];

// Each is a part of its own in the query.
const MAX_WORDS_INSIDE = 10;
