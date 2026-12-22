import { z } from "zod";

import { TemplateType } from "../../records/enums.ts";
import {
  ZDocumentAccessAuthTypesSchema,
  ZDocumentActionAuthTypesSchema,
} from "../document-auth.ts";
import { ZDocumentMetaCreateSchema } from "../document-meta.ts";
import {
  ZDocumentExternalIdSchema,
  ZDocumentTitleSchema,
  ZDocumentVisibilitySchema,
} from "./envelope-schema.ts";

export const ZUpdateEnvelopeRequestSchema = z.object({
  envelopeId: z.string().describe("The ID of the envelope to update."),
  data: z
    .object({
      title: ZDocumentTitleSchema.optional(),
      externalId: ZDocumentExternalIdSchema.nullish(),
      visibility: ZDocumentVisibilitySchema.optional(),
      globalAccessAuth: z
        .array(ZDocumentAccessAuthTypesSchema)
        .describe("The authentication methods required to access the envelope.")
        .optional(),
      globalActionAuth: z
        .array(ZDocumentActionAuthTypesSchema)
        .describe("The authentication methods required to sign the envelope.")
        .optional(),
      folderId: z.string().describe("The ID of the folder containing the envelope.").nullish(),
      templateType: z.nativeEnum(TemplateType).describe("The template type.").optional(),
    })
    .describe("The envelope properties to update.")
    .optional(),
  meta: ZDocumentMetaCreateSchema.describe("The email and signing settings to update.").optional(),
});

export type TUpdateEnvelopeRequest = z.infer<typeof ZUpdateEnvelopeRequestSchema>;

/**
 * The email settings a sender may change while sending an envelope.
 */
export const ZDistributeEnvelopeMetaSchema = ZDocumentMetaCreateSchema.pick({
  subject: true,
  message: true,
  timezone: true,
  dateFormat: true,
  distributionMethod: true,
  redirectUrl: true,
  language: true,
  emailReplyTo: true,
  emailSettings: true,
});

export type TDistributeEnvelopeMeta = z.input<typeof ZDistributeEnvelopeMetaSchema>;
