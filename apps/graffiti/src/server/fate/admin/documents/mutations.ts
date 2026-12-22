import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import {
  ZAdminDeleteRecipientSchema,
  ZAdminUpdateRecipientSchema,
} from "@graffiti/shared/types/admin/recipient.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { z } from "zod";

import { sendDeleteEmail } from "../../../../tools/esignature/documents/send-delete-email.server";
import { adminDeleteRecipient } from "../../../admin/admin-delete-recipient";
import { adminSuperDeleteDocument } from "../../../admin/admin-super-delete-document";
import { unsafeGetEntireEnvelope } from "../../../admin/get-entire-document";
import { updateRecipient } from "../../../admin/update-recipient";
import { jobs } from "../../../jobs/client";
import { readRecord } from "../../define";
import { adminMutation } from "../guard";
import { adminResultDataView } from "../result";

export const ZAdminDeleteDocumentInputSchema = z.object({
  id: z.string(),
  reason: z.string(),
});

export const ZAdminResealDocumentInputSchema = z.object({
  id: z.string(),
});

export const adminDocumentMutations = {
  "adminDocument.delete": adminMutation({
    type: "AdminResult",
    input: ZAdminDeleteDocumentInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id, reason } = input;

      await sendDeleteEmail({
        envelopeId: id,
        reason,
      });

      await adminSuperDeleteDocument({
        envelopeId: id,
        requestMetadata: ctx.metadata.requestMetadata,
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id,
        },
        selection,
      );
    },
  }),

  "adminDocument.reseal": adminMutation({
    type: "AdminResult",
    input: ZAdminResealDocumentInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id } = input;

      const envelope = await unsafeGetEntireEnvelope({
        id: {
          type: "envelopeId",
          id,
        },
        type: EnvelopeType.DOCUMENT,
      });

      const isResealing = isDocumentCompleted(envelope.status);

      await jobs.triggerJob({
        name: "internal.seal-document",
        payload: {
          envelopeId: envelope.id,
          isResealing,
        },
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id: envelope.id,
        },
        selection,
      );
    },
  }),

  "adminRecipient.update": adminMutation({
    type: "AdminResult",
    input: ZAdminUpdateRecipientSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id, name, email, role } = input;

      await updateRecipient({
        id,
        name,
        email,
        role,
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id: String(id),
        },
        selection,
      );
    },
  }),

  "adminRecipient.delete": adminMutation({
    type: "AdminResult",
    input: ZAdminDeleteRecipientSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id, reason } = input;

      await adminDeleteRecipient({
        recipientId: id,
        reason,
        requestMetadata: ctx.metadata,
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id: String(id),
        },
        selection,
      );
    },
  }),
};
