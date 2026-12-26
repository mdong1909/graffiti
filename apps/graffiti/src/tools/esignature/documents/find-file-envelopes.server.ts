import type { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { desc, eq, inArray } from "drizzle-orm";
import type { SQLWrapper } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeItems, envelopes } from "../../../../db/schema/index";

export type FileEnvelopes = {
  /** The last request. */
  envelopeId: string;
  status: DocumentStatus;
  /** The requests before it, the newest first. Each was refused or cancelled. */
  earlierIds: Array<string>;
  /** Any of them was. */
  wasSent: boolean;
};

/** The requests for signatures on each file, by the file's id. A file that was never in one is left out. */
export const findFileEnvelopes = async (fileIds: ReadonlyArray<string> | SQLWrapper) => {
  const requests = await db
    .select({
      fileId: envelopeItems.fileId,
      envelopeId: envelopes.id,
      status: envelopes.status,
    })
    .from(envelopeItems)
    .innerJoin(envelopes, eq(envelopes.id, envelopeItems.envelopeId))
    .where(inArray(envelopeItems.fileId, fileIds))
    .orderBy(desc(envelopes.createdAt), desc(envelopes.id));

  const byFile = new Map<string, FileEnvelopes>();

  for (const { fileId, envelopeId, status } of requests) {
    const last = byFile.get(fileId);
    const wasSent = status !== "DRAFT";

    if (last) {
      last.earlierIds.push(envelopeId);
      last.wasSent ||= wasSent;
    } else {
      byFile.set(fileId, { envelopeId, status, earlierIds: [], wasSent });
    }
  }

  return byFile;
};
