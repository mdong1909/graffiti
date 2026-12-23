import { SuggestionStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, inArray, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { db } from "../../../db/client";
import { filedDocumentFiles, filedDocuments, vendors } from "../../../db/schema/index";

/** Where a filed document came from: a tool, and that tool's own id for it. */
type FiledDocumentSource = {
  tool: "esignature";
  id: string;
};

type FileDocumentOptions = {
  teamId: number;
  source: FiledDocumentSource;
  name: string;
  signedAt: Date;
  /** Null when it isn't clear who it is. */
  vendorName: string | null;
  /** In order. Files keeps these objects, so they must be copies nothing else uses. */
  files: ReadonlyArray<{
    storageKey: string;
    title: string;
    contentPageCount: number;
  }>;
};

/**
 * Files a finished document. Filing the same source again changes nothing, which can leave its copies unused:
 * `findUnfiledStorageKeys` says which.
 */
export const fileDocument = async ({
  teamId,
  source,
  name,
  signedAt,
  vendorName,
  files,
}: FileDocumentOptions) =>
  await db.transaction(async (tx) => {
    const [filed] = await tx
      .insert(filedDocuments)
      .values({
        teamId,
        sourceTool: source.tool,
        sourceId: source.id,
        name,
        signedAt,
      })
      .onConflictDoNothing({
        target: [filedDocuments.sourceTool, filedDocuments.sourceId],
      })
      .returning({
        id: filedDocuments.id,
      });

    if (!filed) {
      return;
    }

    if (vendorName !== null) {
      await tx
        .update(filedDocuments)
        .set({
          vendorId: await findOrCreateVendor(tx, teamId, vendorName),
        })
        .where(eq(filedDocuments.id, filed.id));
    }

    await tx.insert(filedDocumentFiles).values(
      files.map((file, index) => ({
        ...file,
        filedDocumentId: filed.id,
        order: index + 1,
      })),
    );
  });

/** The ids, out of `sourceIds`, that nothing is filed from yet. */
export const findUnfiledSourceIds = async (
  tool: FiledDocumentSource["tool"],
  sourceIds: ReadonlyArray<string>,
) => {
  if (sourceIds.length === 0) {
    return [];
  }

  const filed = await db
    .select({
      sourceId: filedDocuments.sourceId,
    })
    .from(filedDocuments)
    .where(
      and(eq(filedDocuments.sourceTool, tool), inArray(filedDocuments.sourceId, [...sourceIds])),
    );

  const filedIds = new Set(filed.map(({ sourceId }) => sourceId));

  return sourceIds.filter((id) => !filedIds.has(id));
};

/** The stored files, out of `storageKeys`, that no filed document uses. */
export const findUnfiledStorageKeys = async (storageKeys: ReadonlyArray<string>) => {
  const filed = await db
    .select({
      storageKey: filedDocumentFiles.storageKey,
    })
    .from(filedDocumentFiles)
    .where(inArray(filedDocumentFiles.storageKey, [...storageKeys]));

  const filedKeys = new Set(filed.map(({ storageKey }) => storageKey));

  return storageKeys.filter((key) => !filedKeys.has(key));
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
