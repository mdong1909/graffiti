import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { files } from "../../../db/schema/index";
import type { Thing } from "../define-thing";
import { formatFilePath } from "./paths";

/** Where each file opens, by id. One in the trash or gone for good has nowhere. */
export const findFileThings = async (estateId: number, ids: ReadonlyArray<string>) => {
  if (ids.length === 0) {
    return new Map<string, Thing>();
  }

  const rows = await db
    .select({
      id: files.id,
    })
    .from(files)
    .where(and(eq(files.estateId, estateId), inArray(files.id, [...ids]), isNull(files.deletedAt)));

  return new Map(
    rows.map(({ id }): [string, Thing] => [
      id,
      {
        href: formatFilePath(id),
        state: null,
      },
    ]),
  );
};
