import { findFileSigners } from "../esignature/documents/find-file-signers.server";
import { formatDocumentPath } from "../esignature/paths";
import { getShownStatus } from "./file-status";
import { findFiles } from "./find-files.server";
import { formatDay } from "./format-day";
import { matchesWords } from "./matches-words";
import { formatFilePath } from "./paths";
import { requireFilesTeam } from "./require-files-team.server";
import type { FoundFile } from "./search-results";
import { FILE_SEARCH_LIMIT } from "./search-results";

type SearchFilesOptions = {
  userId: number;
  /** Every word has to be somewhere in the file's details or its signers. */
  words: string;
  now: Date;
};

/** The files of the person's estate that match, the last added first. Nothing in the trash. */
export const searchFiles = async ({
  userId,
  words,
  now,
}: SearchFilesOptions): Promise<{ total: number; files: Array<FoundFile> }> => {
  const teamId = await requireFilesTeam(userId, "files.view");

  const all = await findFiles({
    teamId,
    viewer: {
      id: userId,
      canManage: false,
    },
    now,
  });
  const files = all.filter(({ deletedOn }) => deletedOn === null);
  const signers = await findFileSigners(files.map(({ id }) => id));
  const found = files.filter((file) => matchesWords(file, words, signers.get(file.id)));

  return {
    total: found.length,
    files: found.slice(0, FILE_SEARCH_LIMIT).map((file) => ({
      id: file.id,
      name: file.name,
      about: file.vendor ?? `Added ${formatDay(file.addedOn)}`,
      status: getShownStatus(file),
      // A request that isn't signed yet is managed on its own page.
      href:
        file.envelopeId !== null && file.envelopeStatus !== "COMPLETED"
          ? formatDocumentPath(file.envelopeId)
          : formatFilePath(file.id),
    })),
  };
};
