import { z } from "zod";

import { SUPPORTED_LANGUAGE_CODES } from "../../constants/locales.ts";
import { ZDefaultRecipientsSchema } from "../default-recipients.ts";
import { ZDocumentMetaDateFormatSchema, ZDocumentMetaTimezoneSchema } from "../document-meta.ts";

/**
 * Undefined leaves a setting as it is.
 */
export const ZUpdateTeamSettingsRequestSchema = z.object({
  teamId: z.number(),
  data: z.object({
    documentLanguage: z.enum(SUPPORTED_LANGUAGE_CODES).optional(),
    // Null means the signer's local timezone.
    documentTimezone: ZDocumentMetaTimezoneSchema.nullish(),
    documentDateFormat: ZDocumentMetaDateFormatSchema.optional(),
    includeSenderDetails: z.boolean().optional(),
    includeSigningCertificate: z.boolean().optional(),
    includeAuditLog: z.boolean().optional(),
    defaultRecipients: ZDefaultRecipientsSchema.nullish(),
    delegateDocumentOwnership: z.boolean().optional(),
  }),
});

export type TUpdateTeamSettingsRequest = z.infer<typeof ZUpdateTeamSettingsRequestSchema>;
