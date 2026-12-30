import { hashBytes } from "@graffiti/server/crypto/hash-bytes.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { UPLOAD_FILES } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { getExtension, PDF_TYPE, removeFileExtension } from "@graffiti/shared/files/file-types.ts";
import type { PhotoType, UploadType } from "@graffiti/shared/files/file-types.ts";
import { FiledValueSetBy, FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, asc, desc, eq, inArray, isNull, or } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  documentDatas,
  envelopeItems,
  fileCategories,
  files,
  fileVersions,
} from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { putFileServerSide } from "../../server/upload/put-file";
import { findOrCreateVendor, lockVendorNames } from "../vendors/find-or-create-vendor.server";
import { findCopy, lockCopies } from "./find-copy.server";
import { redrawPhoto } from "./photo.server";
import { drawPreview, getTilePictureKey, storePreview } from "./preview.server";
import { requireFilesMembership } from "./require-files-team.server";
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
  /** Of the file as it was picked. */
  sha256?: string | null;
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
  sha256 = hashBytes(bytes),
}: UploadParts & {
  name: string;
  bytes: Uint8Array;
  /** Of the file as it was picked, when `bytes` aren't that. */
  sha256?: string;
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
    sha256,
  };
};

/** Stores a photo as the server drew it again, with a small one for its tile. The bytes that came are never kept. */
const storePhoto = async ({
  name,
  bytes,
  type,
  sha256 = hashBytes(bytes),
}: Pick<NewUpload, "name" | "bytes" | "sha256"> & {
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
    sha256,
  };
};

type NewUpload = {
  name: string;
  bytes: Uint8Array;
  /** Its bytes before the browser made it smaller, as the browser says. */
  originalSize?: number;
  /** Of the file as it was picked, as the browser says. */
  sha256?: string;
  /** Throws `ALREADY_EXISTS` when the estate has this very file. */
  refuseCopy?: boolean;
  /** The same for files uploaded together, which share a post on home. */
  batchId?: string;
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
  { bytes, originalSize = 0, refuseCopy = false, batchId }: NewUpload,
  store: () => Promise<StoredUpload>,
) => {
  const member = await requireFilesMembership(userId, UPLOAD_FILES);
  const { estateId } = member;
  const stored = await store();

  const id = await db
    .transaction(async (tx) => {
      if (refuseCopy && stored.sha256) {
        // Two of the same picked together are sent at once.
        await lockCopies(tx, estateId);

        if (await findCopy(tx, member, stored.sha256)) {
          throw new AppError(AppErrorCode.ALREADY_EXISTS, {
            message: "The estate has this file already",
            userMessage: "This is already in Files.",
          });
        }
      }

      const fileId = await insertUploadedFile(tx, {
        ...stored,
        estateId,
        uploadedById: userId,
        uploadedByVendorId: member.vendorId,
        batchId,
      });

      if (originalSize > bytes.length) {
        await recordEvent(tx, {
          kind: "files.compressed",
          estateId,
          actor: null,
          thingId: fileId,
          data: {
            title: stored.name,
            from: originalSize,
            to: bytes.length,
          },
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
    estateId,
    uploadedById,
    uploadedByVendorId = null,
    name,
    storageKey,
    previewKey,
    sampleKey,
    text,
    sha256,
    contentType = PDF_TYPE,
    batchId,
  }: StoredUpload & {
    estateId: number;
    uploadedById: number;
    /** Who a contractor works for. */
    uploadedByVendorId?: string | null;
    batchId?: string;
  },
) => {
  const title = toFileName(name);

  const [{ id }] = await tx
    .insert(files)
    .values({
      estateId,
      uploadedById,
      uploadedByVendorId,
      contentType,
      name: title,
    })
    .returning({
      id: files.id,
    });

  await addUploadedVersion(tx, id, { storageKey, previewKey, sampleKey, text, sha256 });

  await recordEvent(tx, {
    kind: "files.uploaded",
    estateId,
    actor: {
      userId: uploadedById,
    },
    thingId: id,
    data: {
      title,
      batchId,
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
      estateId: files.estateId,
      name: files.name,
      descriptionSetBy: files.descriptionSetBy,
      vendorSetBy: files.vendorSetBy,
      brokerSetBy: files.brokerSetBy,
    })
    .from(files)
    .where(eq(files.id, fileId))
    .for("no key update");

  await addUploadedVersion(tx, fileId, upload);
  await tx
    .update(fileCategories)
    .set({
      example: null,
      reviewerId: null,
      baseline: null,
      adjustment: null,
    })
    .where(eq(fileCategories.fileId, fileId));

  await tx
    .delete(fileCategories)
    .where(and(eq(fileCategories.fileId, fileId), eq(fileCategories.setBy, FiledValueSetBy.AI)));

  await tx
    .update(files)
    .set({
      categoriesCheckedAt: null,
      ...(file.descriptionSetBy === FiledValueSetBy.AI && {
        description: "",
        descriptionSetBy: null,
      }),
      filingPattern: null,
      tagUndo: null,
      tagFingerprint: null,
      tagPredictions: null,
      filingNotes: null,
      ...(file.vendorSetBy === FiledValueSetBy.AI && { vendorId: null, vendorSetBy: null }),
      ...(file.brokerSetBy === FiledValueSetBy.AI && { brokerId: null, brokerSetBy: null }),
    })
    .where(eq(files.id, fileId));

  await recordEvent(tx, {
    kind: "files.replaced",
    estateId: file.estateId,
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
  { storageKey, previewKey, sampleKey, text, sha256 }: NewVersion,
) => {
  await tx.insert(fileVersions).values({
    fileId,
    kind: FileVersionKind.UPLOADED,
    storageKey,
    previewKey,
    sampleKey,
    text,
    sha256,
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
  const [{ estateId }] = await tx
    .select({
      estateId: files.estateId,
    })
    .from(files)
    .where(eq(files.id, fileId));

  // Before the file, as when someone gives a file its vendor. The other way round, the two could stop each other.
  if (vendorName !== null) {
    await lockVendorNames(tx, estateId);
  }

  const [file] = await tx
    .select({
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
        (vendorName === null ? null : await findOrCreateVendor(tx, estateId, vendorName)),
    })
    .where(eq(files.id, fileId));
};

/** Locks the team's files, out of `ids` and not in the trash, until the transaction ends. Lock an envelope before its files, never after. */
export const lockFiles = async (tx: Tx, estateId: number, ids: ReadonlyArray<string>) =>
  await tx
    .select({
      id: files.id,
      signedAt: files.signedAt,
      contentType: files.contentType,
      bidId: files.bidId,
    })
    .from(files)
    .where(and(eq(files.estateId, estateId), inArray(files.id, [...ids]), isNull(files.deletedAt)))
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

/** What the file is called in the list. Postgres refuses a null character, and nobody can read the others. */
const toFileName = (name: string) =>
  removeFileExtension(name.replaceAll(/\p{Cc}/gu, ""))
    .trim()
    .slice(0, 255) || "Untitled";
