import { z } from "zod";

import { EnvelopeType, RecipientRole } from "../../records/enums.ts";
import { zEmail } from "../../utils/zod.ts";
import {
  ZDocumentAccessAuthTypesSchema,
  ZDocumentActionAuthTypesSchema,
  ZRecipientAccessAuthTypesSchema,
  ZRecipientActionAuthTypesSchema,
} from "../document-auth.ts";
import { ZDocumentFormValuesSchema } from "../document-form-values.ts";
import { ZDocumentMetaCreateSchema } from "../document-meta.ts";
import { ZEnvelopeAttachmentTypeSchema } from "../envelope-attachment.ts";
import { ZEnvelopeFieldAndMetaSchema } from "../field-meta.ts";
import {
  refineFieldGroupIdAllowedForType,
  ZClampedFieldHeightSchema,
  ZClampedFieldPositionXSchema,
  ZClampedFieldPositionYSchema,
  ZClampedFieldWidthSchema,
  ZFieldExternalIdSchema,
  ZFieldGroupIdSchema,
  ZFieldPageNumberSchema,
} from "../field.ts";
import { ZRecipientEmailSchema, ZRecipientSigningOrderSchema } from "../recipient.ts";
import {
  ZDocumentExternalIdSchema,
  ZDocumentTitleSchema,
  ZDocumentVisibilitySchema,
} from "./envelope-schema.ts";

const ZCreateEnvelopeRecipientSchema = z.object({
  email: ZRecipientEmailSchema,
  name: z.string().max(255),
  role: z.nativeEnum(RecipientRole),
  signingOrder: ZRecipientSigningOrderSchema.optional(),
  accessAuth: z.array(ZRecipientAccessAuthTypesSchema).default([]).optional(),
  actionAuth: z.array(ZRecipientActionAuthTypesSchema).default([]).optional(),
});

/**
 * The JSON `payload` part of the create-envelope upload (`routes/api/envelope/create.ts`); the PDFs are its `files`.
 */
export const ZCreateEnvelopePayloadSchema = z.object({
  title: ZDocumentTitleSchema,
  type: z.nativeEnum(EnvelopeType),
  delegatedDocumentOwner: zEmail()
    .describe("The email of the user who will own the document.")
    .optional(),
  externalId: ZDocumentExternalIdSchema.optional(),
  visibility: ZDocumentVisibilitySchema.optional(),
  globalAccessAuth: z.array(ZDocumentAccessAuthTypesSchema).optional(),
  globalActionAuth: z.array(ZDocumentActionAuthTypesSchema).optional(),
  formValues: ZDocumentFormValuesSchema.optional(),
  folderId: z
    .string()
    .describe(
      "The ID of the folder to create the document in. If not provided, the document will be created in the root folder.",
    )
    .optional(),
  recipients: z
    .array(
      ZCreateEnvelopeRecipientSchema.extend({
        fields: ZEnvelopeFieldAndMetaSchema.and(
          z.object({
            identifier: z
              .union([z.string(), z.number().int().min(0)])
              .describe(
                "Either the filename or the zero-based index of the file that was uploaded to attach the field to.",
              )
              .optional(),
            page: ZFieldPageNumberSchema,
            positionX: ZClampedFieldPositionXSchema,
            positionY: ZClampedFieldPositionYSchema,
            width: ZClampedFieldWidthSchema,
            height: ZClampedFieldHeightSchema,
            groupId: ZFieldGroupIdSchema,
            externalId: ZFieldExternalIdSchema,
          }),
        )
          .superRefine(refineFieldGroupIdAllowedForType)
          .array()
          .optional(),
      }),
    )
    .optional(),
  meta: ZDocumentMetaCreateSchema.optional(),
  attachments: z
    .array(
      z.object({
        label: z.string().min(1, "Label is required"),
        data: z.string().url("Must be a valid URL"),
        type: ZEnvelopeAttachmentTypeSchema.optional().default("link"),
      }),
    )
    .optional(),
});

// What a caller sends, before the schema fills in defaults such as a field's `overflow`.
export type TCreateEnvelopePayload = z.input<typeof ZCreateEnvelopePayloadSchema>;
