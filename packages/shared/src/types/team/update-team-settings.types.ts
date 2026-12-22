import { z } from "zod";

import { ZEnvelopeExpirationPeriod } from "../../constants/envelope-expiration.ts";
import { ZEnvelopeReminderSettings } from "../../constants/envelope-reminder.ts";
import { SUPPORTED_LANGUAGE_CODES } from "../../constants/locales.ts";
import { zEmail } from "../../utils/zod.ts";
import { ZDefaultRecipientsSchema } from "../default-recipients.ts";
import { ZDocumentEmailSettingsSchema } from "../document-email.ts";
import { ZDocumentMetaDateFormatSchema, ZDocumentMetaTimezoneSchema } from "../document-meta.ts";
import { DocumentVisibility } from "../document-visibility.ts";

/**
 * Undefined leaves a setting as it is.
 */
export const ZUpdateTeamSettingsRequestSchema = z.object({
  teamId: z.number(),
  data: z.object({
    // Document related settings.
    documentVisibility: z.nativeEnum(DocumentVisibility).optional(),
    documentLanguage: z.enum(SUPPORTED_LANGUAGE_CODES).optional(),
    // Null means the signer's local timezone.
    documentTimezone: ZDocumentMetaTimezoneSchema.nullish(),
    documentDateFormat: ZDocumentMetaDateFormatSchema.optional(),
    includeSenderDetails: z.boolean().optional(),
    includeSigningCertificate: z.boolean().optional(),
    includeAuditLog: z.boolean().optional(),
    typedSignatureEnabled: z.boolean().optional(),
    uploadSignatureEnabled: z.boolean().optional(),
    drawSignatureEnabled: z.boolean().optional(),
    defaultRecipients: ZDefaultRecipientsSchema.nullish(),
    delegateDocumentOwnership: z.boolean().optional(),
    allowDocumentRejection: z.boolean().optional(),
    envelopeExpirationPeriod: ZEnvelopeExpirationPeriod.optional(),
    reminderSettings: ZEnvelopeReminderSettings.optional(),

    // Email related settings.
    emailReplyTo: zEmail().nullish(),
    emailDocumentSettings: ZDocumentEmailSettingsSchema.optional(),

    // AI features settings.
    aiFeaturesEnabled: z.boolean().optional(),
  }),
});

export type TUpdateTeamSettingsRequest = z.infer<typeof ZUpdateTeamSettingsRequestSchema>;
