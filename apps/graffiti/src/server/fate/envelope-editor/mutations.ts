import { db } from "@graffiti/db";
import { EnvelopeType } from "@graffiti/db/enums";
import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { setEnvelopeContents } from "@graffiti/lib/server-only/envelope-content/set-envelope-contents";
import { UNSAFE_deleteEnvelopeItem } from "@graffiti/lib/server-only/envelope-item/delete-envelope-item";
import { UNSAFE_updateEnvelopeItems } from "@graffiti/lib/server-only/envelope-item/update-envelope-items";
import { getEnvelopeWhere } from "@graffiti/lib/server-only/envelope/get-envelope-by-id";
import { setFieldsForDocument } from "@graffiti/lib/server-only/field/set-fields-for-document";
import { setDocumentRecipients } from "@graffiti/lib/server-only/recipient/set-document-recipients";
import { ZSetEnvelopeContentsRequestSchema } from "@graffiti/lib/types/envelope/set-envelope-contents";
import { ZSetEnvelopeFieldsRequestSchema } from "@graffiti/lib/types/envelope/set-envelope-fields";
import { ZSetEnvelopeRecipientsRequestSchema } from "@graffiti/lib/types/envelope/set-envelope-recipients";
import { ZUpdateEnvelopeItemsRequestSchema } from "@graffiti/lib/types/envelope/update-envelope-items";
import { getEnvelopeItemPermissions } from "@graffiti/lib/utils/envelope";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { readRecord, viewerMutation } from "../define";
import { answerWithEnvelope } from "../envelope/mutations";
import { envelopeRecordId } from "../envelope/record-ids";
import { recipientDataView, toRecipientRecord } from "../envelope/types";
import type { Recipient, RecipientRecord } from "../envelope/types";
import {
  envelopeContentDataView,
  fieldDataView,
  toEnvelopeContentRecord,
  toFieldRecord,
} from "./types";
import type { EnvelopeContent, EnvelopeContentRecord, FieldRecord } from "./types";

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

export type EnvelopeContentsSaveRecord = {
  id: string;
  contents: Array<EnvelopeContentRecord>;
  /**
   * JSON text: `Array<{ formId, id }>`, the id each content the save named by its `formId` got.
   */
  assignedIds: string;
};

/**
 * What saving the editor's contents answers. Not a stored record: never readable by id.
 */
export const envelopeContentsSaveDataView = dataView<EnvelopeContentsSaveRecord>(
  "EnvelopeContentsSave",
)({
  id: true,
  contents: list(envelopeContentDataView),
  assignedIds: true,
});

export type EnvelopeContentsSave = Entity<
  typeof envelopeContentsSaveDataView,
  "EnvelopeContentsSave",
  {
    contents: Array<EnvelopeContent>;
  }
>;

const deletedEnvelopeItemDataView = dataView<{ id: string }>("EnvelopeItem")({
  id: true,
});

const ZTeamIdSchema = z.number().int();

export const ZSetEnvelopeRecipientsInputSchema = ZSetEnvelopeRecipientsRequestSchema.extend({
  teamId: ZTeamIdSchema,
});

export const ZSetEnvelopeFieldsInputSchema = ZSetEnvelopeFieldsRequestSchema.extend({
  teamId: ZTeamIdSchema,
});

export const ZSetEnvelopeContentsInputSchema = ZSetEnvelopeContentsRequestSchema.extend({
  teamId: ZTeamIdSchema,
});

export const ZUpdateEnvelopeItemsInputSchema = ZUpdateEnvelopeItemsRequestSchema.extend({
  teamId: ZTeamIdSchema,
});

/**
 * `id` is the envelope item's id: fate's client drops the `EnvelopeItem` record once the delete succeeds.
 */
export const ZDeleteEnvelopeItemInputSchema = z.object({
  teamId: ZTeamIdSchema,
  envelopeId: z.string(),
  id: z.string(),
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

  "envelope.setContents": viewerMutation({
    type: "EnvelopeContentsSave",
    input: ZSetEnvelopeContentsInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeId, contents } = input;

      const result = await setEnvelopeContents({
        userId: viewer.id,
        teamId,
        id: {
          type: "envelopeId",
          id: envelopeId,
        },
        contents,
        requestMetadata: ctx.metadata,
      });

      const assignedIds = result.contents.flatMap((content) =>
        content.formId
          ? [
              {
                formId: content.formId,
                id: content.id,
              },
            ]
          : [],
      );

      return await readRecord(
        ctx,
        envelopeContentsSaveDataView,
        {
          id: crypto.randomUUID(),
          contents: result.contents.map(toEnvelopeContentRecord),
          assignedIds: JSON.stringify(assignedIds),
        },
        selection,
      );
    },
  }),

  "envelope.updateItems": viewerMutation({
    type: "Envelope",
    input: ZUpdateEnvelopeItemsInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeId, data } = input;

      const { envelopeWhere } = await getEnvelopeWhere({
        id: {
          type: "envelopeId",
          id: envelopeId,
        },
        type: null,
        userId: viewer.id,
        teamId,
      });

      const envelope = await db.query.envelopes.findFirst({
        where: envelopeWhere,
        with: {
          recipients: true,
          envelopeItems: true,
        },
      });

      if (!envelope) {
        throw new AppError(AppErrorCode.NOT_FOUND, {
          message: "Envelope not found",
        });
      }

      const permissions = getEnvelopeItemPermissions(envelope, envelope.recipients);

      const hasOrderChange = data.some((item) => {
        if (item.order === undefined) {
          return false;
        }

        const existingItem = envelope.envelopeItems.find((e) => e.id === item.envelopeItemId);

        return !existingItem || existingItem.order !== item.order;
      });

      const hasTitleChange = data.some((item) => item.title !== undefined);

      if (hasTitleChange || hasOrderChange) {
        if (hasTitleChange && !permissions.canTitleBeChanged) {
          throw new AppError(AppErrorCode.INVALID_REQUEST, {
            message: "Envelope item title is not editable",
          });
        }

        if (hasOrderChange && !permissions.canOrderBeChanged) {
          throw new AppError(AppErrorCode.INVALID_REQUEST, {
            message: "Envelope item order is not editable",
          });
        }

        const itemsBelongToEnvelope = data.every((item) =>
          envelope.envelopeItems.some(({ id }) => item.envelopeItemId === id),
        );

        if (!itemsBelongToEnvelope) {
          throw new AppError(AppErrorCode.INVALID_REQUEST, {
            message: "One or more envelope items to update do not exist",
          });
        }

        await UNSAFE_updateEnvelopeItems({
          envelopeId,
          envelopeType: envelope.type,
          existingEnvelopeItems: envelope.envelopeItems,
          data,
          user: {
            name: viewer.name,
            email: viewer.email,
          },
          apiRequestMetadata: ctx.metadata,
        });
      }

      return await answerWithEnvelope(ctx, viewer, envelopeRecordId(teamId, envelopeId), selection);
    },
  }),

  "envelopeItem.delete": viewerMutation({
    type: "EnvelopeItem",
    input: ZDeleteEnvelopeItemInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeId, id } = input;

      const { envelopeWhere } = await getEnvelopeWhere({
        id: {
          type: "envelopeId",
          id: envelopeId,
        },
        type: null,
        userId: viewer.id,
        teamId,
      });

      const envelope = await db.query.envelopes.findFirst({
        where: envelopeWhere,
        with: {
          recipients: true,
        },
      });

      if (!envelope) {
        throw new AppError(AppErrorCode.NOT_FOUND, {
          message: "Envelope not found",
        });
      }

      const { canFileBeChanged } = getEnvelopeItemPermissions(envelope, envelope.recipients);

      if (!canFileBeChanged) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: "Envelope item is not editable",
        });
      }

      await UNSAFE_deleteEnvelopeItem({
        envelopeId,
        envelopeItemId: id,
        user: viewer,
        apiRequestMetadata: ctx.metadata,
      });

      return await readRecord(
        ctx,
        deletedEnvelopeItemDataView,
        {
          id,
        },
        selection,
      );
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
