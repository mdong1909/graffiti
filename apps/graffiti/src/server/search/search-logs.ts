import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TLogSearchInput } from "@graffiti/shared/search/log.ts";
import { and, asc, eq, inArray, lt } from "drizzle-orm";

import { db } from "../../../db/client";
import { files, searchLogs, vendors } from "../../../db/schema/index";
import { requireFilesTeam } from "../../tools/files/require-files-team.server";

/** Keeps a search for the person's estate, without who made it. */
export const logSearch = async (
  userId: number,
  { query, resultCount, picked }: TLogSearchInput,
) => {
  const estateId = await requireFilesTeam(userId, "files.view");

  if (picked?.kind === "file") {
    const file = await db.query.files.findFirst({
      where: and(eq(files.id, picked.id), eq(files.estateId, estateId)),
      columns: {
        id: true,
      },
    });

    if (!file) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "File not found",
      });
    }
  }

  if (picked?.kind === "vendor") {
    const vendor = await db.query.vendors.findFirst({
      where: and(eq(vendors.id, picked.id), eq(vendors.estateId, estateId)),
      columns: {
        id: true,
      },
    });

    if (!vendor) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Vendor not found",
      });
    }
  }

  const [{ id }] = await db
    .insert(searchLogs)
    .values({
      estateId,
      query,
      resultCount,
      pickedKind: picked?.kind ?? null,
      pickedId: picked?.id ?? null,
    })
    .returning({
      id: searchLogs.id,
    });

  return id;
};

/** Deletes up to `limit` searches past their 90 days, and says how many. */
export const deleteOldSearchLogs = async (now: Date, limit: number) => {
  const old = db
    .select({
      id: searchLogs.id,
    })
    .from(searchLogs)
    .where(lt(searchLogs.createdAt, new Date(now.getTime() - KEPT_MS)))
    .orderBy(asc(searchLogs.createdAt))
    .limit(limit);

  const deleted = await db.delete(searchLogs).where(inArray(searchLogs.id, old)).returning({
    id: searchLogs.id,
  });

  return deleted.length;
};

const KEPT_MS = 90 * 24 * 60 * 60 * 1000;
