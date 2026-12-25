import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { fateType } from "../../server/fate/define";

type IssueDraftsRecord = {
  id: string;
  /** JSON text of `ZIssueDraftsSchema`, since fate takes a list of objects for records. */
  drafts: string;
};

export const issueDraftsDataView = dataView<IssueDraftsRecord>("IssueDrafts")({
  id: true,
  drafts: true,
});

export type IssueDrafts = Entity<typeof issueDraftsDataView, "IssueDrafts">;

/** What the AI drafted from a paste. It is only ever an answer to `issue.draft`: nothing keeps it to be read again. */
export const issueDraftsType = fateType<IssueDraftsRecord>({
  view: issueDraftsDataView,
  byIds: async () => [],
});

export default [issueDraftsType];
