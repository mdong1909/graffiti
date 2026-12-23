import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { filedDocumentFiles, filedDocuments } from "../../../db/schema/index";
import { requireFilesTeam } from "./require-files-team.server";

/** One PDF of a filed document, or null when the person's team has none with that id. */
export const readFiledPdf = async (userId: number, fileId: string) => {
  const teamId = await requireFilesTeam(userId, "files.view");

  const [file] = await db
    .select({
      storageKey: filedDocumentFiles.storageKey,
      title: filedDocumentFiles.title,
    })
    .from(filedDocumentFiles)
    .innerJoin(filedDocuments, eq(filedDocuments.id, filedDocumentFiles.filedDocumentId))
    .where(and(eq(filedDocumentFiles.id, fileId), eq(filedDocuments.teamId, teamId)));

  if (!file) {
    return null;
  }

  const bytes = await getStorageProvider().getFile(file.storageKey);

  if (!bytes) {
    throw new Error(`The PDF of filed document file ${fileId} is not in storage.`);
  }

  return {
    title: file.title,
    bytes,
  };
};
