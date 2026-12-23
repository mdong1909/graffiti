import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { fileVersions, files } from "../../../db/schema/index";
import { requireFilesTeam } from "./require-files-team.server";

/** One version of a file, or null when the person's team has none with that id. */
export const readFilePdf = async (userId: number, versionId: string) => {
  const teamId = await requireFilesTeam(userId, "files.view");

  const [file] = await db
    .select({
      storageKey: fileVersions.storageKey,
      name: files.name,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(and(eq(fileVersions.id, versionId), eq(files.teamId, teamId)));

  if (!file) {
    return null;
  }

  const bytes = await getStorageProvider().getFile(file.storageKey);

  if (!bytes) {
    throw new Error(`File version ${versionId} is not in storage.`);
  }

  return {
    name: file.name,
    bytes,
  };
};
