import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  ZCreateVendorInputSchema,
  ZDeleteVendorInputSchema,
  ZMergeVendorsInputSchema,
  ZSetVendorArchivedInputSchema,
  ZUpdateVendorInputSchema,
} from "@graffiti/shared/vendors/inputs.ts";

import type { FateContext } from "../../server/fate/context";
import { readRecord, viewerMutation } from "../../server/fate/define";
import type { FateSelection } from "../../server/fate/define";
import {
  createVendor,
  deleteVendor,
  setVendorArchived,
  updateVendor,
} from "./change-vendor.server";
import {
  findVendorRecords,
  findVendorsPageRecord,
  vendorDataView,
  vendorsPageDataView,
} from "./fate.server";
import { mergeVendors } from "./merge-vendors.server";

export const vendorsMutations = {
  "vendor.create": viewerMutation({
    type: "Vendor",
    input: ZCreateVendorInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readVendor(ctx, await createVendor(viewer.id, input), selection),
  }),

  "vendor.update": viewerMutation({
    type: "Vendor",
    input: ZUpdateVendorInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await updateVendor(viewer.id, input);

      return await readVendor(ctx, input.id, selection);
    },
  }),

  "vendor.setArchived": viewerMutation({
    type: "Vendor",
    input: ZSetVendorArchivedInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await setVendorArchived(viewer.id, input);

      return await readVendor(ctx, input.id, selection);
    },
  }),

  "vendor.delete": viewerMutation({
    type: "VendorsPage",
    input: ZDeleteVendorInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await deleteVendor(viewer.id, input.id);

      return await readVendorsPage(ctx, selection);
    },
  }),

  "vendor.merge": viewerMutation({
    type: "VendorsPage",
    input: ZMergeVendorsInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await mergeVendors(viewer.id, input);

      return await readVendorsPage(ctx, selection);
    },
  }),
};

const readVendor = async (ctx: FateContext, id: string, selection: FateSelection) => {
  const [vendor] = await findVendorRecords(ctx, [id]);

  if (!vendor) {
    throw notFound();
  }

  return await readRecord(ctx, vendorDataView, vendor, selection);
};

/** One is gone from the list, so the whole list is read again. */
const readVendorsPage = async (ctx: FateContext, selection: FateSelection) => {
  const record = await findVendorsPageRecord(ctx);

  if (!record) {
    throw notFound();
  }

  return await readRecord(ctx, vendorsPageDataView, record, selection);
};

const notFound = () =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: "Vendor not found",
  });
