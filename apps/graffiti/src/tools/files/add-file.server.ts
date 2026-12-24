import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { FileVersionKind, SuggestionStatus } from "@graffiti/shared/records/enums.ts";
import { removePdfExtension } from "@graffiti/shared/utils/envelope.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, asc, eq, inArray, isNull, or, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  documentDatas,
  envelopeItems,
  files,
  fileVersions,
  vendors,
} from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { putFileServerSide } from "../../server/upload/put-file";
import { requireFilesTeam } from "./require-files-team.server";

const PDF_TYPE = "application/pdf";

/** What someone uploaded, already in storage. */
export type StoredUpload = {
  name: string;
  storageKey: string;
};

/** Stores a PDF's bytes exactly as they came. */
export const storeUpload = async ({
  name,
  bytes,
}: {
  name: string;
  bytes: Uint8Array;
}): Promise<StoredUpload> => {
  const fileName = toFileName(name);

  const { data: storageKey } = await putFileServerSide({
    name: `${fileName}.pdf`,
    type: PDF_TYPE,
    arrayBuffer: async () => bytes,
  });

  return { name: fileName, storageKey };
};

/** Adds what someone uploaded to their estate's files. The caller checks it is a PDF. */
export const addUploadedPdf = async (
  userId: number,
  upload: { name: string; bytes: Uint8Array },
) => {
  const teamId = await requireFilesTeam(userId, "files.upload");
  const stored = await storeUpload(upload);

  try {
    return await db.transaction(async (tx) => ({
      id: await insertUploadedFile(tx, {
        ...stored,
        teamId,
        uploadedById: userId,
      }),
    }));
  } catch (error) {
    await deleteUnusedObjects([stored.storageKey]);

    throw error;
  }
};

/** Adds a stored upload as a file of its own, and gives the file's id. */
export const insertUploadedFile = async (
  tx: Tx,
  {
    teamId,
    uploadedById,
    name,
    storageKey,
  }: StoredUpload & { teamId: number; uploadedById: number },
) => {
  const title = toFileName(name);

  const [{ id }] = await tx
    .insert(files)
    .values({
      teamId,
      uploadedById,
      contentType: PDF_TYPE,
      name: title,
    })
    .returning({
      id: files.id,
    });

  await addUploadedVersion(tx, id, storageKey);

  await recordEvent(tx, {
    kind: "files.uploaded",
    teamId,
    actor: {
      userId: uploadedById,
    },
    thingId: id,
    data: {
      title,
    },
  });

  return id;
};

/** Puts a newer upload in place of a file's last one, which is kept. */
export const replaceUploadedFile = async (
  tx: Tx,
  { fileId, storageKey, userId }: { fileId: string; storageKey: string; userId: number },
) => {
  await addUploadedVersion(tx, fileId, storageKey);

  const [file] = await tx
    .select({
      teamId: files.teamId,
      name: files.name,
    })
    .from(files)
    .where(eq(files.id, fileId));

  await recordEvent(tx, {
    kind: "files.replaced",
    teamId: file.teamId,
    actor: {
      userId,
    },
    thingId: fileId,
    data: {
      title: file.name,
    },
  });
};

const addUploadedVersion = async (tx: Tx, fileId: string, storageKey: string) => {
  await tx.insert(fileVersions).values({
    fileId,
    kind: FileVersionKind.UPLOADED,
    storageKey,
  });
};

type SignedVersion = {
  fileId: string;
  /** Nothing may change or delete this object afterwards. */
  storageKey: string;
  contentPageCount: number;
  signedAt: Date;
  /** Null when it isn't clear who it is. */
  vendorName: string | null;
};

/** Gives a file its signed PDF. Does nothing when it has this one already. */
export const addSignedVersion = async (
  tx: Tx,
  { fileId, storageKey, contentPageCount, signedAt, vendorName }: SignedVersion,
) => {
  const [file] = await tx
    .select({
      teamId: files.teamId,
      signedAt: files.signedAt,
      vendorId: files.vendorId,
    })
    .from(files)
    .where(eq(files.id, fileId))
    .for("no key update");

  await tx
    .insert(fileVersions)
    .values({
      fileId,
      kind: FileVersionKind.SIGNED,
      storageKey,
      contentPageCount,
    })
    .onConflictDoNothing();

  await tx
    .update(files)
    .set({
      signedAt: file.signedAt ?? signedAt,
      vendorId:
        file.vendorId ??
        (vendorName === null ? null : await findOrCreateVendor(tx, file.teamId, vendorName)),
    })
    .where(eq(files.id, fileId));
};

/** Locks the team's files, out of `ids` and not in the trash, until the transaction ends. Lock an envelope before its files, never after. */
export const lockFiles = async (tx: Tx, teamId: number, ids: ReadonlyArray<string>) =>
  await tx
    .select({
      id: files.id,
      signedAt: files.signedAt,
    })
    .from(files)
    .where(and(eq(files.teamId, teamId), inArray(files.id, [...ids]), isNull(files.deletedAt)))
    .orderBy(asc(files.id))
    .for("no key update");

/** Deletes the stored objects, out of `storageKeys`, that no file or request uses. */
export const deleteUnusedObjects = async (storageKeys: ReadonlyArray<string>) => {
  const used = await db
    .select({
      storageKey: fileVersions.storageKey,
    })
    .from(fileVersions)
    .where(inArray(fileVersions.storageKey, [...storageKeys]));

  const inRequests = await db
    .select({
      data: documentDatas.data,
      initialData: documentDatas.initialData,
    })
    .from(documentDatas)
    .innerJoin(envelopeItems, eq(envelopeItems.documentDataId, documentDatas.id))
    .where(
      or(
        inArray(documentDatas.data, [...storageKeys]),
        inArray(documentDatas.initialData, [...storageKeys]),
      ),
    );

  const usedKeys = new Set([
    ...used.map(({ storageKey }) => storageKey),
    ...inRequests.flatMap(({ data, initialData }) => [data, initialData]),
  ]);

  for (const storageKey of storageKeys.filter((key) => !usedKeys.has(key))) {
    await getStorageProvider()
      .deleteFile(storageKey)
      .catch((error: unknown) => {
        logger.warn({ err: error, storageKey }, "Failed to delete a stored PDF nothing uses");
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
