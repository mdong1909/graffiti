import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

export type AdminResultRecord = {
  id: string;
};

/**
 * What an admin mutation answers when it has no record to hand back (a delete, a job it started): the id it acted
 * on. Never readable by id.
 */
export const adminResultDataView = dataView<AdminResultRecord>("AdminResult")({
  id: true,
});

export type AdminResult = Entity<typeof adminResultDataView, "AdminResult">;
