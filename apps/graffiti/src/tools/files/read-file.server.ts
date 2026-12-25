import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { PDF_TYPE } from "@graffiti/shared/files/file-types.ts";
import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { fileVersions, files } from "../../../db/schema/index";
import { requireFilesTeam } from "./require-files-team.server";

/** One version of a file, or null when the person's team has none with that id. One in the trash doesn't open. */
export const readFileVersion = async (userId: number, versionId: string) => {
  const teamId = await requireFilesTeam(userId, "files.view");

  const [file] = await db
    .select({
      storageKey: fileVersions.storageKey,
      name: files.name,
      contentType: files.contentType,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(and(eq(fileVersions.id, versionId), eq(files.teamId, teamId), isNull(files.deletedAt)));

  if (!file) {
    return null;
  }

  return await readStored(file);
};

/** The picture of one version, or null when it has none or the person's team has no such version. */
export const readFilePreview = async (userId: number, versionId: string) => {
  const teamId = await requireFilesTeam(userId, "files.view");

  const [version] = await db
    .select({
      previewKey: fileVersions.previewKey,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(and(eq(fileVersions.id, versionId), eq(files.teamId, teamId), isNull(files.deletedAt)));

  return version?.previewKey ? await getStorageProvider().getFile(version.previewKey) : null;
};

/** The newest upload of a team's PDF, signed or not, or null when the team has no such file or it is a photo. */
export const readUploadedPdf = async (teamId: number, fileId: string) => {
  const [file] = await db
    .select({
      storageKey: fileVersions.storageKey,
      name: files.name,
      contentType: files.contentType,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(
      and(
        eq(files.id, fileId),
        eq(files.teamId, teamId),
        eq(files.contentType, PDF_TYPE),
        isNull(files.deletedAt),
        eq(fileVersions.kind, FileVersionKind.UPLOADED),
      ),
    )
    .orderBy(desc(fileVersions.createdAt))
    .limit(1);

  return file ? await readStored(file) : null;
};

type StoredFile = {
  storageKey: string;
  name: string;
  contentType: string;
};

const readStored = async ({ storageKey, name, contentType }: StoredFile) => {
  const bytes = await getStorageProvider().getFile(storageKey);

  if (!bytes) {
    throw new Error(`${storageKey} is not in storage.`);
  }

  return { name, contentType, bytes };
};
