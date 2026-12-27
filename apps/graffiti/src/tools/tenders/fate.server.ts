import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import { findVendorChoices } from "../vendors/find-or-create-vendor.server";
import type { VendorChoice } from "../vendors/find-or-create-vendor.server";
import { findTenders } from "./find-tenders.server";
import type { TenderRecord } from "./find-tenders.server";

/** Times are ISO. A vendor's `hasBid` says whether they sent one, and their `bid` is null until the tender closes. */
export const tenderDataView = dataView<TenderRecord>("Tender")({
  id: true,
  title: true,
  description: true,
  closesAt: true,
  isClosed: true,
  createdBy: true,
  bidCount: true,
  vendors: true,
  activity: true,
});

export type Tender = Entity<typeof tenderDataView, "Tender">;

type TendersPageRecord = {
  /** The team's id. */
  id: string;
  tenders: Array<TenderRecord>;
  /** The vendors there are to invite. */
  vendorChoices: Array<VendorChoice>;
};

export const tendersPageDataView = dataView<TendersPageRecord>("TendersPage")({
  id: true,
  tenders: list(tenderDataView),
  vendorChoices: true,
});

export type TendersPage = Entity<
  typeof tendersPageDataView,
  "TendersPage",
  { tenders: Array<Tender> }
>;

export const findTenderRecords = async (ctx: FateContext, ids: ReadonlyArray<string>) => {
  const membership = await ctx.getMembership();

  return membership ? await findTenders(membership.estateId, ids) : [];
};

export const tenderType = fateType<TenderRecord>({
  view: tenderDataView,
  byIds: async ({ ctx, ids }) => await findTenderRecords(ctx, ids),
  root: {
    name: "tender",
    id: (_ctx, args) => (typeof args?.id === "string" ? args.id : null),
  },
});

export const tendersPageType = fateType<TendersPageRecord>({
  view: tendersPageDataView,
  byIds: async ({ ctx, ids }) => {
    const membership = await ctx.getMembership();

    if (!membership || !ids.includes(String(membership.estateId))) {
      return [];
    }

    const { estateId } = membership;
    const [tenders, vendorChoices] = await Promise.all([
      findTenders(estateId),
      findVendorChoices(estateId),
    ]);

    return [
      {
        id: String(estateId),
        tenders,
        vendorChoices,
      },
    ];
  },
  root: {
    name: "tenders",
    id: async (ctx) => {
      const membership = await ctx.getMembership();

      return membership ? String(membership.estateId) : null;
    },
  },
});

export default [tenderType, tendersPageType];
