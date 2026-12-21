import { z } from 'zod';
import { BRANDING_CSS_MAX_LENGTH } from '../../constants/branding';
import { ZEnvelopeExpirationPeriod } from '../../constants/envelope-expiration';
import { ZEnvelopeReminderSettings } from '../../constants/envelope-reminder';
import { SUPPORTED_LANGUAGE_CODES } from '../../constants/locales';
import { zEmail } from '../../utils/zod';
import { ZCssVarsSchema } from '../css-vars';
import { ZDefaultRecipientsSchema } from '../default-recipients';
import { ZDocumentEmailSettingsSchema } from '../document-email';
import { ZDocumentMetaDateFormatSchema, ZDocumentMetaTimezoneSchema } from '../document-meta';
import { DocumentVisibility } from '../document-visibility';

export const ZUpdateOrganisationSettingsRequestSchema = z.object({
  organisationId: z.string(),
  data: z.object({
    // Document related settings.
    documentVisibility: z.nativeEnum(DocumentVisibility).optional(),
    documentLanguage: z.enum(SUPPORTED_LANGUAGE_CODES).optional(),
    documentTimezone: ZDocumentMetaTimezoneSchema.nullish(), // Null means local timezone.
    documentDateFormat: ZDocumentMetaDateFormatSchema.optional(),
    includeSenderDetails: z.boolean().optional(),
    includeSigningCertificate: z.boolean().optional(),
    includeAuditLog: z.boolean().optional(),
    typedSignatureEnabled: z.boolean().optional(),
    uploadSignatureEnabled: z.boolean().optional(),
    drawSignatureEnabled: z.boolean().optional(),
    defaultRecipients: ZDefaultRecipientsSchema.nullish(),
    delegateDocumentOwnership: z.boolean().nullish(),
    allowDocumentRejection: z.boolean().optional(),
    envelopeExpirationPeriod: ZEnvelopeExpirationPeriod.optional(),
    reminderSettings: ZEnvelopeReminderSettings.optional(),

    // Branding related settings.
    brandingEnabled: z.boolean().optional(),
    brandingUrl: z.string().optional(),
    brandingCompanyDetails: z.string().optional(),
    brandingColors: ZCssVarsSchema.nullish(),
    brandingCss: z.string().max(BRANDING_CSS_MAX_LENGTH).optional(),

    // Email related settings.
    emailReplyTo: zEmail().nullish(),
    // emailReplyToName: z.string().optional(),
    emailDocumentSettings: ZDocumentEmailSettingsSchema.optional(),

    // AI features settings.
    aiFeaturesEnabled: z.boolean().optional(),
  }),
});

export type TUpdateOrganisationSettingsRequest = z.infer<typeof ZUpdateOrganisationSettingsRequestSchema>;
