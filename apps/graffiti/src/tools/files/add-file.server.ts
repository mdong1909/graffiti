import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { getExtension, PDF_TYPE, removeFileExtension } from "@graffiti/shared/files/file-types.ts";
import type { PhotoType, UploadType } from "@graffiti/shared/files/file-types.ts";
import {
  FiledValueSetBy,
  FileVersionKind,
  SuggestionStatus,
} from "@graffiti/shared/records/enums.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  documentDatas,
  envelopeItems,
  fileCategories,
  files,
  fileVersions,
  vendors,
} from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { putFileServerSide } from "../../server/upload/put-file";
import { redrawPhoto } from "./photo.server";
import { drawPreview, getTilePictureKey, storePreview } from "./preview.server";
import { requireFilesTeam } from "./require-files-team.server";
import { storeSample } from "./sample.server";
import { readSearchText } from "./search-text";
import { startCategorizingFile } from "./start-categorizing.server";

/** What someone uploaded, already in storage. */
export type StoredUpload = {
  name: string;
  storageKey: string;
  /** Null when it has no picture. */
  previewKey: string | null;
  /** Null when the AI has nothing to read of it. */
  sampleKey: string | null;
  /** Its words, for search. */
  text?: string | null;
  /** A PDF when left out. */
  contentType?: PhotoType | typeof PDF_TYPE;
};

type StoredObjects = Pick<StoredUpload, "storageKey" | "previewKey" | "sampleKey">;

type NewVersion = Omit<StoredUpload, "name" | "contentType">;

/** What a browser sends with a PDF. */
export type UploadParts = {
  /** A picture of its first page. */
  preview: File | null;
  /** What the AI reads of it, as `ZFileSampleSchema`. */
  sample: File | null;
  /** Its words, for search. */
  text?: File | null;
};

/** Stores a PDF's bytes exactly as they came, and what the browser sent with them. */
export const storeUpload = async ({
  name,
  bytes,
  preview,
  sample,
  text,
}: UploadParts & {
  name: string;
  bytes: Uint8Array;
}): Promise<StoredUpload> => {
  const fileName = toFileName(name);

  const { data: storageKey } = await putFileServerSide({
    name: `${fileName}.pdf`,
    type: PDF_TYPE,
    arrayBuffer: async () => bytes,
  });

  const [previewKey, sampleKey] = await Promise.all([storePreview(preview), storeSample(sample)]);

  return {
    name: fileName,
    storageKey,
    previewKey,
    sampleKey,
    text: await readSearchText(text ?? null),
  };
};

/** Stores a photo as the server drew it again, with a small one for its tile. The bytes that came are never kept. */
const storePhoto = async ({
  name,
  bytes,
  type,
}: {
  name: string;
  bytes: Uint8Array;
  type: Exclude<UploadType, typeof PDF_TYPE>;
}): Promise<StoredUpload> => {
  const photo = await redrawPhoto(bytes, type);
  const fileName = toFileName(name);

  const { data: storageKey } = await putFileServerSide({
    name: `${fileName}.${getExtension(photo.type)}`,
    type: photo.type,
    arrayBuffer: async () => photo.bytes,
  });

  return {
    name: fileName,
    contentType: photo.type,
    storageKey,
    previewKey: await drawPreview(photo.bytes),
    sampleKey: null,
  };
};

type NewUpload = {
  name: string;
  bytes: Uint8Array;
  /** Its bytes before the browser made it smaller, as the browser says. */
  originalSize?: number;
};

/** Adds a PDF to the uploader's estate's files. The caller checks it is one. */
export const addUploadedPdf = async (userId: number, upload: UploadParts & NewUpload) =>
  await addUpload(userId, upload, async () => await storeUpload(upload));

/** Adds a photo to the uploader's estate's files. `type` is what its bytes say it is. */
export const addUploadedPhoto = async (
  userId: number,
  photo: NewUpload & { type: Exclude<UploadType, typeof PDF_TYPE> },
) => await addUpload(userId, photo, async () => await storePhoto(photo));

const addUpload = async (
  userId: number,
  { bytes, originalSize = 0 }: NewUpload,
  store: () => Promise<StoredUpload>,
) => {
  const teamId = await requireFilesTeam(userId, "files.upload");
  const stored = await store();

  const id = await db
    .transaction(async (tx) => {
      const fileId = await insertUploadedFile(tx, {
        ...stored,
        teamId,
        uploadedById: userId,
      });

      if (originalSize > bytes.length) {
        await recordEvent(tx, {
          kind: "files.compressed",
          teamId,
          actor: null,
          thingId: fileId,
          data: {
            title: stored.name,
            from: originalSize,
            to: bytes.length,
          },
          isPosted: false,
        });
      }

      return fileId;
    })
    .catch(async (error: unknown) => {
      await deleteUnusedObjects(getStoredKeys(stored));

      throw error;
    });

  await startCategorizingFile(id);

  return { id };
};

/** Adds a stored upload as a file of its own, and gives the file's id. */
export const insertUploadedFile = async (
  tx: Tx,
  {
    teamId,
    uploadedById,
    name,
    storageKey,
    previewKey,
    sampleKey,
    text,
    contentType = PDF_TYPE,
  }: StoredUpload & { teamId: number; uploadedById: number },
) => {
  const title = toFileName(name);

  const [{ id }] = await tx
    .insert(files)
    .values({
      teamId,
      uploadedById,
      contentType,
      name: title,
    })
    .returning({
      id: files.id,
    });

  await addUploadedVersion(tx, id, { storageKey, previewKey, sampleKey, text });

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

/**
 * Puts a newer upload in place of a file's last one, which is kept. The AI's categories were read from that one, so
 * they go. A person's stay.
 */
export const replaceUploadedFile = async (
  tx: Tx,
  { fileId, upload, userId }: { fileId: string; upload: NewVersion; userId: number },
) => {
  // Locked before the new version is added, so an AI run still reading the last one can't save its answer after this.
  const [file] = await tx
    .select({
      teamId: files.teamId,
      name: files.name,
    })
    .from(files)
    .where(eq(files.id, fileId))
    .for("no key update");

  await addUploadedVersion(tx, fileId, upload);

  await tx
    .delete(fileCategories)
    .where(and(eq(fileCategories.fileId, fileId), eq(fileCategories.setBy, FiledValueSetBy.AI)));

  await tx
    .update(files)
    .set({
      categoriesCheckedAt: null,
    })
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

const addUploadedVersion = async (
  tx: Tx,
  fileId: string,
  { storageKey, previewKey, sampleKey, text }: NewVersion,
) => {
  await tx.insert(fileVersions).values({
    fileId,
    kind: FileVersionKind.UPLOADED,
    storageKey,
    previewKey,
    sampleKey,
    text,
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

  // Sealing runs where no page can be drawn, and the first page is the upload's with signatures on it.
  const [upload] = await tx
    .select({
      previewKey: fileVersions.previewKey,
    })
    .from(fileVersions)
    .where(and(eq(fileVersions.fileId, fileId), eq(fileVersions.kind, FileVersionKind.UPLOADED)))
    .orderBy(desc(fileVersions.createdAt))
    .limit(1);

  await tx
    .insert(fileVersions)
    .values({
      fileId,
      kind: FileVersionKind.SIGNED,
      storageKey,
      previewKey: upload?.previewKey,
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
      contentType: files.contentType,
      bidId: files.bidId,
    })
    .from(files)
    .where(and(eq(files.teamId, teamId), inArray(files.id, [...ids]), isNull(files.deletedAt)))
    .orderBy(asc(files.id))
    .for("no key update");

/** Where a version's PDF, its picture, the part of that on its tile and its sample are stored. */
export const getStoredKeys = ({ storageKey, previewKey, sampleKey }: StoredObjects) =>
  [storageKey, previewKey, previewKey && getTilePictureKey(previewKey), sampleKey].filter(
    (key) => key !== null,
  );

/** The stored objects, out of `storageKeys`, that a version of some file uses. */
export const findUsedKeys = async (tx: Pick<Tx, "select">, storageKeys: ReadonlyArray<string>) => {
  const versions = await tx
    .select({
      storageKey: fileVersions.storageKey,
      previewKey: fileVersions.previewKey,
      sampleKey: fileVersions.sampleKey,
    })
    .from(fileVersions)
    .where(
      or(
        inArray(fileVersions.storageKey, [...storageKeys]),
        inArray(fileVersions.previewKey, [...storageKeys]),
        inArray(fileVersions.sampleKey, [...storageKeys]),
      ),
    );

  return versions.flatMap(getStoredKeys);
};

/** Deletes the stored objects, out of `storageKeys`, that no file or request uses. */
export const deleteUnusedObjects = async (storageKeys: ReadonlyArray<string>) => {
  const used = await findUsedKeys(db, storageKeys);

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
    ...used,
    ...inRequests.flatMap(({ data, initialData }) => [data, initialData]),
  ]);

  for (const storageKey of storageKeys.filter((key) => !usedKeys.has(key))) {
    await getStorageProvider()
      .deleteFile(storageKey)
      .catch((error: unknown) => {
        logger.warn({ err: error, storageKey }, "Failed to delete a stored file nothing uses");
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
  removeFileExtension(name.replaceAll(/\p{Cc}/gu, ""))
    .trim()
    .slice(0, 255) || "Untitled";
