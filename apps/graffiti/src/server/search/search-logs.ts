import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { SearchPickKind, TLogSearchInput } from "@graffiti/shared/search/log.ts";
import { and, asc, eq, inArray, lt } from "drizzle-orm";

import { db } from "../../../db/client";
import {
  categories,
  equipment,
  files,
  issues,
  searchLogs,
  tenders,
  vendors,
} from "../../../db/schema/index";
import { requireFilesTeam } from "../../tools/files/require-files-team.server";

/** Keeps a search for the person's estate, without who made it. */
export const logSearch = async (
  userId: number,
  { query, resultCount, picked }: TLogSearchInput,
) => {
  const estateId = await requireFilesTeam(userId, "files.view");

  const table = picked && RECORD_TABLES.get(picked.kind);

  if (table) {
    const [record] = await db
      .select({
        id: table.id,
      })
      .from(table)
      .where(and(eq(table.id, picked.id), eq(table.estateId, estateId)));

    if (!record) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Search result not found",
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

/** Where a picked record is looked up, so another estate's is refused. A place on the map has no one table. */
const RECORD_TABLES = new Map<
  SearchPickKind,
  | typeof categories
  | typeof equipment
  | typeof files
  | typeof issues
  | typeof tenders
  | typeof vendors
>([
  ["tag", categories],
  ["file", files],
  ["issue", issues],
  ["equipment", equipment],
  ["vendor", vendors],
  ["tender", tenders],
]);
