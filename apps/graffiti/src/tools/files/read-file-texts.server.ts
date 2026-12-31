import { readPdfPages } from "@graffiti/server/pdf/read-pdf-pages.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { PDF_TYPE } from "@graffiti/shared/files/file-types.ts";
import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { files, fileVersions } from "../../../db/schema/index";
import { buildSearchText } from "./search-text";

const MAX_TEXTS = 20;

/**
 * The uploads whose words the server hasn't read for search, the newest first. The uploader's browser may have run out of
 * time, and files from before search kept words have none. A bid is left out: its words stay as private as its object.
 */
export const findUnreadTextIds = async () => {
  const unread = await db
    .select({
      id: fileVersions.id,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(
      and(
        eq(fileVersions.kind, FileVersionKind.UPLOADED),
        isNull(fileVersions.textReadAt),
        eq(files.contentType, PDF_TYPE),
        isNull(files.bidId),
        isNull(files.deletedAt),
      ),
    )
    .orderBy(desc(fileVersions.createdAt))
    .limit(MAX_TEXTS);

  return unread.map(({ id }) => id);
};

/** Reads all of an upload's words for search. What its uploader's browser found stays when there are none. */
export const readFileText = async (versionId: string, now: Date) => {
  // Marked first, so a PDF too big for the Worker isn't tried again and again.
  const [version] = await db
    .update(fileVersions)
    .set({
      textReadAt: now,
    })
    .where(eq(fileVersions.id, versionId))
    .returning({
      storageKey: fileVersions.storageKey,
    });

  if (!version) {
    return;
  }

  let bytes: Uint8Array | null;

  try {
    bytes = await getStorageProvider().getFile(version.storageKey);
  } catch (error) {
    await db
      .update(fileVersions)
      .set({
        textReadAt: null,
      })
      .where(eq(fileVersions.id, versionId));

    throw error;
  }

  const text = buildSearchText((bytes && (await readPdfPages(bytes))) ?? []).trim();

  if (text !== "") {
    await db
      .update(fileVersions)
      .set({
        text,
      })
      .where(eq(fileVersions.id, versionId));
  }
};
