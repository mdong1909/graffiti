import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import type { FateContext } from "../../server/fate/context";
import { readRecord, viewerMutation } from "../../server/fate/define";
import type { FateSelection } from "../../server/fate/define";
import { findTenderRecords, tenderDataView } from "./fate.server";
import { createTender, inviteVendors, resendInvite } from "./invite-vendors.server";
import { ZCreateTenderSchema, ZInviteVendorsSchema, ZResendInviteSchema } from "./schema";

export const tendersMutations = {
  "tender.create": viewerMutation({
    type: "Tender",
    input: ZCreateTenderSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readTenderRecord(ctx, await createTender(viewer.id, input), selection),
  }),

  "tender.inviteVendors": viewerMutation({
    type: "Tender",
    input: ZInviteVendorsSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await inviteVendors(viewer.id, input);

      return await readTenderRecord(ctx, input.id, selection);
    },
  }),

  "tender.resendInvite": viewerMutation({
    type: "Tender",
    input: ZResendInviteSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await resendInvite(viewer.id, input);

      return await readTenderRecord(ctx, input.id, selection);
    },
  }),
};

const readTenderRecord = async (ctx: FateContext, id: string, selection: FateSelection) => {
  const [record] = await findTenderRecords(ctx, [id]);

  if (!record) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Tender not found",
    });
  }

  return await readRecord(ctx, tenderDataView, record, selection);
};
