import type { OpenPage } from "@graffiti/server/browser/browser-run.ts";
import { createFileDownloadToken } from "@graffiti/server/storage/file-download-token.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { ONE_DAY } from "@graffiti/shared/constants/time.ts";
import { PDF_TYPE } from "@graffiti/shared/files/file-types.ts";
import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq, gt, isNull, notExists } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import { files, fileVersions } from "../../../db/schema/index";
import { deleteUnusedObjects, getStoredKeys } from "./add-file.server";
import { storePreview } from "./preview.server";
import { READ_PDF_ELEMENT_ID, readReadPdfResult } from "./read-pdf-result";
import { storeSample } from "./sample.server";
import { readSearchText } from "./search-text";

// Over what `read-stored-pdf.ts` allows itself, which gives what it has by then.
const TIMEOUT_MS = 75_000;

/**
 * Reads a PDF that came without what the AI reads, because it was emailed or its uploader's browser ran out of time. The
 * server's browser opens `/read-pdf/[token]`, which reads it as an uploader's would. What the upload did bring stays.
 * Says whether the AI has something to read now that it didn't.
 */
export const readUnreadPdf = async ({
  fileId,
  openPage,
}: {
  fileId: string;
  openPage: OpenPage;
}) => {
  const upload = await findUpload(fileId);

  if (!upload || upload.sampleKey !== null) {
    return false;
  }

  const token = createFileDownloadToken({ key: upload.storageKey, now: Date.now() });

  const html = await openPage({
    url: `${getAppUrl()}/read-pdf/${token}`,
    selector: `#${READ_PDF_ELEMENT_ID}`,
    timeoutMs: TIMEOUT_MS,
  });

  const result = readReadPdfResult(html);

  if (!result) {
    throw new Error("The browser couldn't read the PDF");
  }

  const [previewKey, sampleKey, text] = await Promise.all([
    upload.previewKey ??
      storePreview(result.preview === null ? null : toFile(fromBase64(result.preview))),
    storeSample(result.sample === null ? null : toFile(result.sample)),
    upload.text ?? readSearchText(result.text === null ? null : toFile(result.text)),
  ]);

  const saved = await db
    .update(fileVersions)
    .set({
      previewKey,
      sampleKey,
      text,
    })
    .where(and(eq(fileVersions.id, upload.id), isNull(fileVersions.sampleKey)))
    .returning({
      id: fileVersions.id,
    });

  // Deleted for good, or read by another run, while this one was reading.
  if (saved.length === 0) {
    await deleteUnusedObjects(
      getStoredKeys({ storageKey: upload.storageKey, previewKey, sampleKey }),
    );

    return false;
  }

  return sampleKey !== null;
};

const MAX_UNREAD_PDFS = 20;

/** The newest PDFs of the last week that the AI has nothing to read of. An older one, like one with a password, never will. */
export const findUnreadPdfIds = async (now: Date) => {
  const newerVersions = alias(fileVersions, "newerVersions");

  const unread = await db
    .select({
      id: files.id,
    })
    .from(files)
    .innerJoin(fileVersions, eq(fileVersions.fileId, files.id))
    .where(
      and(
        eq(files.contentType, PDF_TYPE),
        isNull(files.bidId),
        isNull(files.deletedAt),
        eq(fileVersions.kind, FileVersionKind.UPLOADED),
        isNull(fileVersions.sampleKey),
        gt(fileVersions.createdAt, new Date(now.getTime() - 7 * ONE_DAY)),
        // Only a file's newest upload is read, so a replaced one would take a place in the batch every day.
        notExists(
          db
            .select({
              id: newerVersions.id,
            })
            .from(newerVersions)
            .where(
              and(
                eq(newerVersions.fileId, files.id),
                eq(newerVersions.kind, FileVersionKind.UPLOADED),
                gt(newerVersions.createdAt, fileVersions.createdAt),
              ),
            ),
        ),
      ),
    )
    .orderBy(desc(fileVersions.createdAt))
    .limit(MAX_UNREAD_PDFS);

  return [...new Set(unread.map(({ id }) => id))];
};

/** The newest upload of a PDF. A bid is left out, because it's stored encrypted. */
const findUpload = async (fileId: string) => {
  const [upload] = await db
    .select({
      id: fileVersions.id,
      storageKey: fileVersions.storageKey,
      previewKey: fileVersions.previewKey,
      sampleKey: fileVersions.sampleKey,
      text: fileVersions.text,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(
      and(
        eq(files.id, fileId),
        eq(files.contentType, PDF_TYPE),
        isNull(files.bidId),
        isNull(files.deletedAt),
        eq(fileVersions.kind, FileVersionKind.UPLOADED),
      ),
    )
    .orderBy(desc(fileVersions.createdAt))
    .limit(1);

  return upload;
};

const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text), (character) => character.charCodeAt(0));

const toFile = (part: string | Uint8Array<ArrayBuffer>) => new File([part], "part");
