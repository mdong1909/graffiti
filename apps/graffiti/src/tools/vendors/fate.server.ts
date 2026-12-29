import type { Vendor as VendorDetails, VendorProject } from "@graffiti/shared/vendors/vendor.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { db } from "../../../db/client";
import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import { findCategories } from "../files/categories.server";
import { countProjectIssues, findProjects } from "../issues/find-projects.server";
import { findContractorVendors } from "./contractor-vendors.server";
import { findVendors } from "./find-vendors.server";

/** Days are `YYYY-MM-DD`, in the estate's time zone. */
export const vendorDataView = dataView<VendorDetails>("Vendor")({
  id: true,
  name: true,
  uen: true,
  logoImageId: true,
  aliases: true,
  archivedOn: true,
  categories: true,
  contacts: true,
  history: true,
  bidUen: true,
  canDelete: true,
  access: true,
});

export type Vendor = Entity<typeof vendorDataView, "Vendor">;

type VendorsPageRecord = {
  /** The team's id. */
  id: string;
  vendors: Array<VendorDetails>;
  /** The kinds of work a vendor can do, from the estate's own list. */
  categories: Array<{ id: string; name: string; aliases: Array<string> }>;
  /** The ones the viewer may see, the newest first, with the vendors on each now. */
  projects: Array<VendorProject & { vendorIds: Array<string> }>;
  /** The vendors that can go on a project, as someone who works for them has access or is invited. */
  contractorVendorIds: Array<string>;
};

export const vendorsPageDataView = dataView<VendorsPageRecord>("VendorsPage")({
  id: true,
  vendors: list(vendorDataView),
  categories: true,
  projects: true,
  contractorVendorIds: true,
});

export type VendorsPage = Entity<
  typeof vendorsPageDataView,
  "VendorsPage",
  { vendors: Array<Vendor> }
>;

export const findVendorRecords = async (ctx: FateContext, ids?: ReadonlyArray<string>) => {
  const membership = await ctx.getMembership();

  if (!ctx.viewer || !membership) {
    return [];
  }

  return await findVendors({
    estateId: membership.estateId,
    viewer: {
      id: ctx.viewer.id,
      access: membership,
    },
    ids,
  });
};

export const findVendorsPageRecord = async (
  ctx: FateContext,
): Promise<VendorsPageRecord | null> => {
  const membership = await ctx.getMembership();

  if (!membership) {
    return null;
  }

  const [vendors, categories, projects, issueCounts, contractorVendors] = await Promise.all([
    findVendorRecords(ctx),
    findCategories(membership.estateId),
    findProjects(membership),
    countProjectIssues(membership.estateId),
    findContractorVendors(db, membership.estateId),
  ]);

  return {
    id: String(membership.estateId),
    vendors,
    categories: categories.map(({ id, name, aliases }) => ({ id, name, aliases })),
    projects: projects.map(({ id, name, isClosed, vendors: on }) => ({
      id,
      name,
      isClosed,
      issueCount: issueCounts.get(id) ?? 0,
      vendorIds: on.map((vendor) => vendor.id),
    })),
    contractorVendorIds: contractorVendors.map(({ id }) => id),
  };
};

export const vendorType = fateType<VendorDetails>({
  view: vendorDataView,
  byIds: async ({ ctx, ids }) => await findVendorRecords(ctx, ids),
});

/** Every vendor of the viewer's team at once: an estate has few enough to search and sort in the browser. */
export const vendorsPageType = fateType<VendorsPageRecord>({
  view: vendorsPageDataView,
  byIds: async ({ ctx, ids }) => {
    const record = await findVendorsPageRecord(ctx);

    return record && ids.includes(record.id) ? [record] : [];
  },
  root: {
    name: "vendors",
    id: async (ctx) => {
      const membership = await ctx.getMembership();

      return membership ? String(membership.estateId) : null;
    },
  },
});

export default [vendorType, vendorsPageType];
