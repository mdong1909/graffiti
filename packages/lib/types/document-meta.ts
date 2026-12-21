import { DocumentDistributionMethod, DocumentSigningOrder } from '@graffiti/db/enums';
import { DocumentMetaSchema } from '@graffiti/db/zod';
import { VALID_DATE_FORMAT_VALUES } from '@graffiti/lib/constants/date-formats';
import { ZEnvelopeExpirationPeriod } from '@graffiti/lib/constants/envelope-expiration';
import { ZEnvelopeReminderSettings } from '@graffiti/lib/constants/envelope-reminder';
import { SUPPORTED_LANGUAGE_CODES } from '@graffiti/lib/constants/locales';
import { isHttpUrl } from '@graffiti/lib/utils/is-http-url';
import { zEmail } from '@graffiti/lib/utils/zod';
import { z } from 'zod';

import { ZDocumentEmailSettingsSchema } from './document-email';

/**
 * The full document response schema.
 *
 * Mainly used for returning a single document from the API.
 */
const ZDocumentMetaSchema = DocumentMetaSchema.pick({
  signingOrder: true,
  distributionMethod: true,
  id: true,
  subject: true,
  message: true,
  timezone: true,
  dateFormat: true,
  redirectUrl: true,
  typedSignatureEnabled: true,
  uploadSignatureEnabled: true,
  drawSignatureEnabled: true,
  allowDocumentRejection: true,
  language: true,
  emailSettings: true,
});

export type TDocumentMeta = z.infer<typeof ZDocumentMetaSchema>;

export const ZDocumentMetaTimezoneSchema = z
  .string()
  .describe('The timezone to use for date fields and signing the document. Example Etc/UTC, Australia/Melbourne');

export const ZDocumentMetaDateFormatSchema = z
  .enum(VALID_DATE_FORMAT_VALUES)
  .describe('The date format to use for date fields and signing the document.');

export type TDocumentMetaDateFormat = z.infer<typeof ZDocumentMetaDateFormatSchema>;

const ZDocumentMetaRedirectUrlSchema = z
  .string()
  .describe('The URL to which the recipient should be redirected after signing the document.')
  .refine((value) => value === undefined || value === '' || isHttpUrl(value), {
    message: 'Please enter a valid URL, make sure you include http:// or https:// part of the url.',
  });

const ZDocumentMetaLanguageSchema = z
  .enum(SUPPORTED_LANGUAGE_CODES)
  .describe('The language to use for email communications with recipients.');

const ZDocumentMetaSubjectSchema = z
  .string()
  .max(254)
  .describe('The subject of the email that will be sent to the recipients.');

const ZDocumentMetaMessageSchema = z
  .string()
  .max(5000)
  .describe('The message of the email that will be sent to the recipients.');

const ZDocumentMetaDistributionMethodSchema = z
  .nativeEnum(DocumentDistributionMethod)
  .describe('The distribution method to use when sending the document to the recipients.');

const ZDocumentMetaTypedSignatureEnabledSchema = z
  .boolean()
  .describe('Whether to allow recipients to sign using a typed signature.');

const ZDocumentMetaDrawSignatureEnabledSchema = z
  .boolean()
  .describe('Whether to allow recipients to sign using a draw signature.');

const ZDocumentMetaUploadSignatureEnabledSchema = z
  .boolean()
  .describe('Whether to allow recipients to sign using an uploaded signature.');

const ZDocumentMetaAllowDocumentRejectionSchema = z
  .boolean()
  .describe(
    'Whether recipients can reject the document from the signing page. Defaults to the organisation or team document preference.',
  );

/**
 * Note: Any updates to this will cause public API changes. You will need to update
 * all corresponding areas where this is used (some places that use this needs to pass
 * it through to another function).
 */
export const ZDocumentMetaCreateSchema = z.object({
  subject: ZDocumentMetaSubjectSchema.optional(),
  message: ZDocumentMetaMessageSchema.optional(),
  timezone: ZDocumentMetaTimezoneSchema.optional(),
  dateFormat: ZDocumentMetaDateFormatSchema.optional(),
  distributionMethod: ZDocumentMetaDistributionMethodSchema.optional(),
  signingOrder: z.nativeEnum(DocumentSigningOrder).optional(),
  allowDictateNextSigner: z.boolean().optional(),
  redirectUrl: ZDocumentMetaRedirectUrlSchema.optional(),
  language: ZDocumentMetaLanguageSchema.optional(),
  typedSignatureEnabled: ZDocumentMetaTypedSignatureEnabledSchema.optional(),
  uploadSignatureEnabled: ZDocumentMetaUploadSignatureEnabledSchema.optional(),
  drawSignatureEnabled: ZDocumentMetaDrawSignatureEnabledSchema.optional(),
  allowDocumentRejection: ZDocumentMetaAllowDocumentRejectionSchema.optional(),
  emailId: z.string().nullish(),
  emailReplyTo: zEmail().nullish(),
  emailSettings: ZDocumentEmailSettingsSchema.nullish(),
  envelopeExpirationPeriod: ZEnvelopeExpirationPeriod.nullish(),
  reminderSettings: ZEnvelopeReminderSettings.nullish(),
});
