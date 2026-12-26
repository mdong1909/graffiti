import { eq, inArray } from "drizzle-orm";
import type { SQLWrapper } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeItems, recipients } from "../../../../db/schema/index";

/** The names and emails of everyone ever asked to sign each file, by the file's id. */
export const findFileSigners = async (fileIds: ReadonlyArray<string> | SQLWrapper) => {
  const rows = await db
    .select({
      fileId: envelopeItems.fileId,
      name: recipients.name,
      email: recipients.email,
    })
    .from(envelopeItems)
    .innerJoin(recipients, eq(recipients.envelopeId, envelopeItems.envelopeId))
    .where(inArray(envelopeItems.fileId, fileIds));

  const signers = new Map<string, Array<string>>();

  for (const { fileId, name, email } of rows) {
    signers.set(fileId, [...(signers.get(fileId) ?? []), name, email]);
  }

  return signers;
};
