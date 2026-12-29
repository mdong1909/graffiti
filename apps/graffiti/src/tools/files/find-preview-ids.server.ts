import { desc, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { fileVersions } from "../../../db/schema/index";

/** The version whose picture shows each file as it is now, by the file's id. Left out for one without a picture. */
export const findPreviewIds = async (fileIds: ReadonlyArray<string>) => {
  if (fileIds.length === 0) {
    return new Map<string, string>();
  }

  const latest = await db
    .selectDistinctOn([fileVersions.fileId], {
      id: fileVersions.id,
      fileId: fileVersions.fileId,
      previewKey: fileVersions.previewKey,
    })
    .from(fileVersions)
    .where(inArray(fileVersions.fileId, [...fileIds]))
    .orderBy(fileVersions.fileId, desc(fileVersions.createdAt));

  return new Map(
    latest.flatMap(({ id, fileId, previewKey }): Array<[string, string]> =>
      previewKey ? [[fileId, id]] : [],
    ),
  );
};
