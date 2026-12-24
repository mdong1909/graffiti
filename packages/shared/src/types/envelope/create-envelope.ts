import { z } from "zod";

import { EnvelopeType, RecipientRole } from "../../records/enums.ts";
import { zEmail } from "../../utils/zod.ts";
import { ZDocumentAccessAuthTypesSchema } from "../document-auth.ts";
import { ZDocumentFormValuesSchema } from "../document-form-values.ts";
import { ZDocumentMetaCreateSchema } from "../document-meta.ts";
import { ZEnvelopeFieldAndMetaSchema } from "../field-meta.ts";
import {
  ZClampedFieldHeightSchema,
  ZClampedFieldPositionXSchema,
  ZClampedFieldPositionYSchema,
  ZClampedFieldWidthSchema,
  ZFieldPageNumberSchema,
} from "../field.ts";
import { ZRecipientEmailSchema, ZRecipientSigningOrderSchema } from "../recipient.ts";
import { ZDocumentTitleSchema } from "./envelope-schema.ts";

const ZCreateEnvelopeRecipientSchema = z.object({
  email: ZRecipientEmailSchema,
  name: z.string().max(255),
  role: z.nativeEnum(RecipientRole),
  signingOrder: ZRecipientSigningOrderSchema.optional(),
  accessAuth: z.array(ZDocumentAccessAuthTypesSchema).default([]).optional(),
});

/**
 * The JSON `payload` part of the create-envelope upload (`routes/api/files/envelope/create.ts`); the PDF is its `file`.
 */
export const ZCreateEnvelopePayloadSchema = z.object({
  title: ZDocumentTitleSchema,
  type: z.nativeEnum(EnvelopeType),
  delegatedDocumentOwner: zEmail()
    .describe("The email of the user who will own the document.")
    .optional(),
  globalAccessAuth: z.array(ZDocumentAccessAuthTypesSchema).optional(),
  formValues: ZDocumentFormValuesSchema.optional(),
  recipients: z
    .array(
      ZCreateEnvelopeRecipientSchema.extend({
        fields: ZEnvelopeFieldAndMetaSchema.and(
          z.object({
            page: ZFieldPageNumberSchema,
            positionX: ZClampedFieldPositionXSchema,
            positionY: ZClampedFieldPositionYSchema,
            width: ZClampedFieldWidthSchema,
            height: ZClampedFieldHeightSchema,
          }),
        )
          .array()
          .optional(),
      }),
    )
    .optional(),
  meta: ZDocumentMetaCreateSchema.optional(),
});

// What a caller sends, before the schema fills in defaults such as a checkbox's `direction`.
export type TCreateEnvelopePayload = z.input<typeof ZCreateEnvelopePayloadSchema>;
