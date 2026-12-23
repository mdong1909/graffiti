import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { FileVersionKind, SuggestionStatus } from "@graffiti/shared/records/enums.ts";
import { removePdfExtension } from "@graffiti/shared/utils/envelope.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, eq, inArray, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { files, fileVersions, vendors } from "../../../db/schema/index";
import { putFileServerSide } from "../../server/upload/put-file";
import { requireFilesTeam } from "./require-files-team.server";

const PDF_TYPE = "application/pdf";

/** Adds what someone uploaded to their estate's files, its bytes kept exactly as they came. The caller checks it is a PDF. */
export const addUploadedPdf = async (
  userId: number,
  { name, bytes }: { name: string; bytes: Uint8Array },
) => {
  const teamId = await requireFilesTeam(userId, "files.upload");

  const fileName = toFileName(name);

  const { data: storageKey } = await putFileServerSide({
    name: `${fileName}.pdf`,
    type: PDF_TYPE,
    arrayBuffer: async () => bytes,
  });

  try {
    return await db.transaction(async (tx) => {
      const [file] = await tx
        .insert(files)
        .values({
          teamId,
          uploadedById: userId,
          contentType: PDF_TYPE,
          name: fileName,
        })
        .returning({
          id: files.id,
        });

      await tx.insert(fileVersions).values({
        fileId: file.id,
        kind: FileVersionKind.UPLOADED,
        storageKey,
      });

      return file;
    });
  } catch (error) {
    await deleteUnusedObjects([storageKey]);

    throw error;
  }
};

type SignedPdf = {
  teamId: number;
  uploadedById: number;
  name: string;
  signedAt: Date;
  /** Null when it isn't clear who it is. */
  vendorName: string | null;
  /** Files keeps this object, so it must be a copy nothing else uses. */
  storageKey: string;
  contentPageCount: number;
};

/** Adds a PDF that was signed here, and gives the file's id. */
export const addSignedPdf = async (
  tx: Tx,
  { vendorName, storageKey, contentPageCount, ...file }: SignedPdf,
) => {
  const [{ id }] = await tx
    .insert(files)
    .values({
      ...file,
      contentType: PDF_TYPE,
      vendorId: vendorName === null ? null : await findOrCreateVendor(tx, file.teamId, vendorName),
    })
    .returning({
      id: files.id,
    });

  await tx.insert(fileVersions).values({
    fileId: id,
    kind: FileVersionKind.SIGNED,
    storageKey,
    contentPageCount,
  });

  return id;
};

/** Deletes the stored objects, out of `storageKeys`, that no file uses. */
export const deleteUnusedObjects = async (storageKeys: ReadonlyArray<string>) => {
  const used = await db
    .select({
      storageKey: fileVersions.storageKey,
    })
    .from(fileVersions)
    .where(inArray(fileVersions.storageKey, [...storageKeys]));

  const usedKeys = new Set(used.map(({ storageKey }) => storageKey));

  for (const storageKey of storageKeys.filter((key) => !usedKeys.has(key))) {
    await getStorageProvider()
      .deleteFile(storageKey)
      .catch((error: unknown) => {
        logger.warn({ err: error, storageKey }, "Failed to delete a stored PDF no file uses");
      });
  }
};

export const findOrCreateVendor = async (tx: Tx, teamId: number, name: string) => {
  await tx
    .insert(vendors)
    .values({
      teamId,
      name,
      status: SuggestionStatus.APPROVED,
    })
    .onConflictDoNothing();

  const [vendor] = await tx
    .select({
      id: vendors.id,
    })
    .from(vendors)
    .where(and(eq(vendors.teamId, teamId), eq(sql`lower(${vendors.name})`, sql`lower(${name})`)));

  return vendor.id;
};

/** What the file is called in the list. Postgres refuses a null character, and nobody can read the others. */
const toFileName = (name: string) =>
  removePdfExtension(name.replaceAll(/\p{Cc}/gu, ""))
    .trim()
    .slice(0, 255) || "Untitled";
