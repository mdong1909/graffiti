import { inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeItems } from "../../../../db/schema/index";

/** The envelope each file was signed in, by the file's id. A file that was never in one is left out. */
export const findFileEnvelopes = async (fileIds: ReadonlyArray<string>) => {
  const items = await db
    .select({
      fileId: envelopeItems.fileId,
      envelopeId: envelopeItems.envelopeId,
    })
    .from(envelopeItems)
    .where(inArray(envelopeItems.fileId, [...fileIds]));

  return new Map(items.map(({ fileId, envelopeId }) => [fileId, envelopeId]));
};
