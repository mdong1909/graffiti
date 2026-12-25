import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { fileVersions, files } from "../../../db/schema/index";
import { requireFilesTeam } from "./require-files-team.server";

/** One version of a file, or null when the person's team has none with that id. One in the trash doesn't open. */
export const readFilePdf = async (userId: number, versionId: string) => {
  const teamId = await requireFilesTeam(userId, "files.view");

  const [file] = await db
    .select({
      storageKey: fileVersions.storageKey,
      name: files.name,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(and(eq(fileVersions.id, versionId), eq(files.teamId, teamId), isNull(files.deletedAt)));

  if (!file) {
    return null;
  }

  return await readStored(file);
};

/** The picture of one version's first page, or null when it has none or the person's team has no such version. */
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

/** The newest upload of a team's file, signed or not, or null when the team has no such file. */
export const readUpload = async (teamId: number, fileId: string) => {
  const [file] = await db
    .select({
      storageKey: fileVersions.storageKey,
      name: files.name,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(
      and(
        eq(files.id, fileId),
        eq(files.teamId, teamId),
        isNull(files.deletedAt),
        eq(fileVersions.kind, FileVersionKind.UPLOADED),
      ),
    )
    .orderBy(desc(fileVersions.createdAt))
    .limit(1);

  return file ? await readStored(file) : null;
};

const readStored = async ({ storageKey, name }: { storageKey: string; name: string }) => {
  const bytes = await getStorageProvider().getFile(storageKey);

  if (!bytes) {
    throw new Error(`${storageKey} is not in storage.`);
  }

  return { name, bytes };
};
