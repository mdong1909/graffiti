import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { ZRenameEnvelopeItemRequestSchema } from "@graffiti/shared/types/envelope/rename-envelope-item.ts";
import { ZSetEnvelopeFieldsRequestSchema } from "@graffiti/shared/types/envelope/set-envelope-fields.ts";
import { ZSetEnvelopeRecipientsRequestSchema } from "@graffiti/shared/types/envelope/set-envelope-recipients.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { db } from "../../../../db/client";
import { readRecord, viewerMutation } from "../../../server/fate/define";
import { recipientDataView, toRecipientRecord } from "../documents/fate.server";
import type { Recipient, RecipientRecord } from "../documents/fate.server";
import { getEnvelopeWhere } from "../documents/get-envelope-by-id.server";
import { assertEnvelopeIsDraft } from "../documents/lock-draft-envelope.server";
import { answerWithEnvelope } from "../documents/mutations.server";
import { envelopeRecordId } from "../documents/record-ids.server";
import { UNSAFE_renameEnvelopeItem } from "../documents/rename-envelope-item.server";
import { setDocumentRecipients } from "../documents/set-document-recipients.server";
import { fieldDataView, toFieldRecord } from "./fate.server";
import type { FieldRecord } from "./fate.server";
import { setFieldsForDocument } from "./set-fields-for-document.server";

/**
 * What saving the editor's fields answers: the envelope's fields as stored after the save.
 */
const envelopeFieldsDataView = dataView<{ id: string; fields: Array<FieldRecord> }>("Envelope")({
  id: true,
  fields: list(fieldDataView),
});

export type EnvelopeRecipientsSaveRecord = {
  id: string;
  recipients: Array<RecipientRecord>;
  /**
   * JSON text: `Array<{ clientId, id }>`, the id each recipient the save named by its `clientId` got.
   */
  assignedIds: string;
};

/**
 * What saving the editor's recipients answers. Not a stored record: never readable by id.
 */
export const envelopeRecipientsSaveDataView = dataView<EnvelopeRecipientsSaveRecord>(
  "EnvelopeRecipientsSave",
)({
  id: true,
  recipients: list(recipientDataView),
  assignedIds: true,
});

export type EnvelopeRecipientsSave = Entity<
  typeof envelopeRecipientsSaveDataView,
  "EnvelopeRecipientsSave",
  {
    recipients: Array<Recipient>;
  }
>;

const ZTeamIdSchema = z.number().int();

export const ZSetEnvelopeRecipientsInputSchema = ZSetEnvelopeRecipientsRequestSchema.extend({
  teamId: ZTeamIdSchema,
});

export const ZSetEnvelopeFieldsInputSchema = ZSetEnvelopeFieldsRequestSchema.extend({
  teamId: ZTeamIdSchema,
});

export const ZRenameEnvelopeItemInputSchema = ZRenameEnvelopeItemRequestSchema.extend({
  teamId: ZTeamIdSchema,
});

export const envelopeEditorMutations = {
  "envelope.setRecipients": viewerMutation({
    type: "EnvelopeRecipientsSave",
    input: ZSetEnvelopeRecipientsInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeId, envelopeType, recipients } = input;

      assertDocument(envelopeType);

      const { recipients: saved } = await setDocumentRecipients({
        userId: viewer.id,
        teamId,
        id: {
          type: "envelopeId",
          id: envelopeId,
        },
        recipients,
        requestMetadata: ctx.metadata,
      });

      const assignedIds = saved.flatMap((recipient) =>
        recipient.clientId
          ? [
              {
                clientId: recipient.clientId,
                id: recipient.id,
              },
            ]
          : [],
      );

      return await readRecord(
        ctx,
        envelopeRecipientsSaveDataView,
        {
          id: crypto.randomUUID(),
          recipients: saved.map(toRecipientRecord),
          assignedIds: JSON.stringify(assignedIds),
        },
        selection,
      );
    },
  }),

  "envelope.setFields": viewerMutation({
    type: "Envelope",
    input: ZSetEnvelopeFieldsInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeId, envelopeType, fields } = input;

      assertDocument(envelopeType);

      const result = await setFieldsForDocument({
        userId: viewer.id,
        teamId,
        id: {
          type: "envelopeId",
          id: envelopeId,
        },
        fields: fields.map((field) => ({
          ...field,
          pageNumber: field.page,
          pageX: field.positionX,
          pageY: field.positionY,
          pageWidth: field.width,
          pageHeight: field.height,
        })),
        requestMetadata: ctx.metadata,
      });

      return await readRecord(
        ctx,
        envelopeFieldsDataView,
        {
          id: envelopeRecordId(teamId, envelopeId),
          fields: result.fields.map(toFieldRecord),
        },
        selection,
      );
    },
  }),

  "envelope.renameItem": viewerMutation({
    type: "Envelope",
    input: ZRenameEnvelopeItemInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeId, envelopeItemId, title } = input;

      const { envelopeWhere } = await getEnvelopeWhere({
        id: {
          type: "envelopeId",
          id: envelopeId,
        },
        type: null,
        userId: viewer.id,
        teamId,
        permission: "esignature.send",
      });

      const envelope = await db.query.envelopes.findFirst({
        where: envelopeWhere,
      });

      if (!envelope) {
        throw new AppError(AppErrorCode.NOT_FOUND, {
          message: "Envelope not found",
        });
      }

      assertEnvelopeIsDraft(envelope);

      await UNSAFE_renameEnvelopeItem({
        envelopeId,
        envelopeItemId,
        title,
        user: {
          name: viewer.name,
          email: viewer.email,
        },
        apiRequestMetadata: ctx.metadata,
      });

      return await answerWithEnvelope(ctx, viewer, envelopeRecordId(teamId, envelopeId), selection);
    },
  }),
};

const assertDocument = (envelopeType: EnvelopeType) => {
  if (envelopeType !== EnvelopeType.DOCUMENT) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Templates are not supported",
    });
  }
};
