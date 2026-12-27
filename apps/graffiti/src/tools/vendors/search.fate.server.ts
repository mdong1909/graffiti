import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { fateType } from "../../server/fate/define";
import { argsRecordId, parseArgsRecordId } from "../../server/fate/team/args-record-id";
import type { FoundVendor } from "./search-results";
import { searchVendors } from "./search-vendors.server";

const ZVendorSearchArgsSchema = z.object({
  query: z.string().trim().min(1).max(1024),
});

type VendorSearchRecord = {
  id: string;
  /** How many vendors match, with the ones past the limit. */
  total: number;
  vendors: Array<FoundVendor>;
};

export const vendorSearchDataView = dataView<VendorSearchRecord>("VendorSearch")({
  id: true,
  total: true,
  vendors: true,
});

export type VendorSearch = Entity<typeof vendorSearchDataView, "VendorSearch">;

/** The header's search of the viewer's own estate. An id holds only what was typed, never whose vendors to look in. */
export const vendorSearchType = fateType<VendorSearchRecord>({
  view: vendorSearchDataView,
  byIds: async ({ ctx, ids }) => {
    const membership = await ctx.getMembership();

    if (!membership) {
      return [];
    }

    const records = await Promise.all(
      ids.map(async (id) => {
        const args = parseArgsRecordId(ZVendorSearchArgsSchema, id);

        return (
          args && {
            id,
            ...(await searchVendors({ estateId: membership.estateId, words: args.query })),
          }
        );
      }),
    );

    return records.filter((record) => record !== null);
  },
  root: {
    name: "vendorSearch",
    id: (_ctx, args) => argsRecordId(ZVendorSearchArgsSchema, args),
  },
});

export default [vendorSearchType];
