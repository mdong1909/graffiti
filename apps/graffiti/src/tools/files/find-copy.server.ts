import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { and, asc, eq, gt, isNull, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { files, fileVersions } from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { isVisibleFile } from "./visible-files.server";

/**
 * The file the member may see whose last upload is the very file with this SHA-256, whatever either is called. Null when there
 * is none, or only in the trash. One they may not see is no copy, or an upload would tell them that it exists.
 */
export const findCopy = async (
  tx: Pick<Tx, "select">,
  member: ActiveMembership,
  sha256: string,
) => {
  const newer = alias(fileVersions, "newer");

  const [copy] = await tx
    .select({
      id: files.id,
      name: files.name,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(
      and(
        eq(fileVersions.sha256, sha256),
        isVisibleFile(member),
        isNull(files.deletedAt),
        notExists(
          db
            .select({
              id: newer.id,
            })
            .from(newer)
            .where(
              and(
                eq(newer.fileId, fileVersions.fileId),
                eq(newer.kind, FileVersionKind.UPLOADED),
                gt(newer.createdAt, fileVersions.createdAt),
              ),
            ),
        ),
      ),
    )
    .orderBy(asc(files.createdAt))
    .limit(1);

  return copy ?? null;
};

/** Lets one transaction at a time add a file that mustn't be a copy to the estate. */
export const lockCopies = async (tx: Tx, estateId: number) => {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('file-copies'), ${estateId})`);
};
