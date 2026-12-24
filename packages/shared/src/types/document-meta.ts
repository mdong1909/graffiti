import { z } from "zod";

import { VALID_DATE_FORMAT_VALUES } from "../constants/date-formats.ts";
import { SUPPORTED_LANGUAGE_CODES } from "../constants/locales.ts";
import { DocumentDistributionMethod, DocumentSigningOrder } from "../records/enums.ts";
import { DocumentMetaSchema } from "../records/rows.ts";

/**
 * The full document response schema.
 *
 * Mainly used for returning a single document from the API.
 */
const ZDocumentMetaSchema = DocumentMetaSchema.pick({
  signingOrder: true,
  distributionMethod: true,
  id: true,
  message: true,
  timezone: true,
  dateFormat: true,
  language: true,
});

export type TDocumentMeta = z.infer<typeof ZDocumentMetaSchema>;

export const ZDocumentMetaTimezoneSchema = z
  .string()
  .describe(
    "The timezone to use for date fields and signing the document. Example Etc/UTC, Australia/Melbourne",
  );

export const ZDocumentMetaDateFormatSchema = z
  .enum(VALID_DATE_FORMAT_VALUES)
  .describe("The date format to use for date fields and signing the document.");

const ZDocumentMetaLanguageSchema = z
  .enum(SUPPORTED_LANGUAGE_CODES)
  .describe("The language to use for email communications with recipients.");

const ZDocumentMetaMessageSchema = z
  .string()
  .max(5000)
  .describe("The message of the email that will be sent to the recipients.");

const ZDocumentMetaDistributionMethodSchema = z
  .nativeEnum(DocumentDistributionMethod)
  .describe("The distribution method to use when sending the document to the recipients.");

/**
 * Note: Any updates to this will cause public API changes. You will need to update
 * all corresponding areas where this is used (some places that use this needs to pass
 * it through to another function).
 */
export const ZDocumentMetaCreateSchema = z.object({
  message: ZDocumentMetaMessageSchema.optional(),
  timezone: ZDocumentMetaTimezoneSchema.optional(),
  dateFormat: ZDocumentMetaDateFormatSchema.optional(),
  distributionMethod: ZDocumentMetaDistributionMethodSchema.optional(),
  signingOrder: z.nativeEnum(DocumentSigningOrder).optional(),
  allowDictateNextSigner: z.boolean().optional(),
  language: ZDocumentMetaLanguageSchema.optional(),
});
