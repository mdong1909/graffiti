import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, eq, inArray, notExists } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentDatas, envelopeItems } from "../../../../db/schema/index";
import { deleteUnusedObjects } from "../../files/add-file.server";

/**
 * Deletes signing's own copies of PDFs, out of `documentDataIds`, that no request has any more. Call it once the change
 * that let go of them has committed. A failure is only logged, because that change stands.
 */
export const discardWorkingCopies = async (documentDataIds: ReadonlyArray<string>) => {
  try {
    const discarded = await db
      .delete(documentDatas)
      .where(
        and(
          inArray(documentDatas.id, [...documentDataIds]),
          notExists(
            db
              .select({
                id: envelopeItems.id,
              })
              .from(envelopeItems)
              .where(eq(envelopeItems.documentDataId, documentDatas.id)),
          ),
        ),
      )
      .returning({
        data: documentDatas.data,
        initialData: documentDatas.initialData,
      });

    await deleteUnusedObjects([
      ...new Set(discarded.flatMap(({ data, initialData }) => [data, initialData])),
    ]);
  } catch (error) {
    logger.warn({ err: error, documentDataIds }, "Failed to delete signing's copies of PDFs");
  }
};
