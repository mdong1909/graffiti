import { z } from "zod";

import { ZDefaultRecipientsSchema } from "../default-recipients.ts";
import { ZDocumentMetaDateFormatSchema, ZDocumentMetaTimezoneSchema } from "../document-meta.ts";
import { ZMcstNumberSchema } from "./mcst-number.ts";

/**
 * Undefined leaves a setting as it is.
 */
export const ZUpdateTeamSettingsRequestSchema = z.object({
  estateId: z.number(),
  data: z.object({
    // Null or empty clears it.
    mcstNumber: ZMcstNumberSchema.nullish(),
    // Null means the signer's local timezone.
    documentTimezone: ZDocumentMetaTimezoneSchema.nullish(),
    documentDateFormat: ZDocumentMetaDateFormatSchema.optional(),
    includeSenderDetails: z.boolean().optional(),
    includeSigningCertificate: z.boolean().optional(),
    defaultRecipients: ZDefaultRecipientsSchema.nullish(),
    delegateDocumentOwnership: z.boolean().optional(),
    issueOwnerId: z.number().int().optional(),
    // The user ids of the members who may email files to the estate.
    fileEmailSenderIds: z.array(z.number().int()).max(1000).optional(),
  }),
});

export type TUpdateTeamSettingsRequest = z.infer<typeof ZUpdateTeamSettingsRequestSchema>;
