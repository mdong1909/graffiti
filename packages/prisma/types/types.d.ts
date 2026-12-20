import type {
  TAdminRuleActionRuns,
  TAdminRuleContext,
  TAdminRuleDefinition,
  TAdminRuleTrigger,
} from '@graffiti/lib/types/admin-rules';
import type { TAdminTagType } from '@graffiti/lib/types/admin-tags';

import type { TEnvelopeExpirationPeriod } from '@graffiti/lib/constants/envelope-expiration';
import type { TEnvelopeReminderSettings } from '@graffiti/lib/constants/envelope-reminder';
import type { TCscSessionItems } from '@graffiti/lib/types/csc-session';
import type { TCssVarsSchema as TCssVars } from '@graffiti/lib/types/css-vars';
import type { TDataContentMeta } from '@graffiti/lib/types/data-content-meta';
import type { TDefaultRecipient } from '@graffiti/lib/types/default-recipients';
import type { TDocumentAuthOptions, TRecipientAuthOptions } from '@graffiti/lib/types/document-auth';
import type { TDocumentEmailSettings } from '@graffiti/lib/types/document-email';
import type { TDocumentFormValues } from '@graffiti/lib/types/document-form-values';
import type { TEnvelopeAttachmentType } from '@graffiti/lib/types/envelope-attachment';
import type { TEnvelopeContentMeta } from '@graffiti/lib/types/envelope-content-meta';
import type { TFieldMetaNotOptionalSchema } from '@graffiti/lib/types/field-meta';
import type { TClaimFlags, TRateLimitArray } from '@graffiti/lib/types/subscription';

/**
 * Global types for Prisma.Json instances.
 */
declare global {
  namespace PrismaJson {
    type ClaimFlags = TClaimFlags;
    type RateLimitArray = TRateLimitArray;

    type CscSessionItems = TCscSessionItems;

    // Nullable columns: including null lets app code write null, which Prisma stores as DB NULL.
    type EnvelopeExpirationPeriod = TEnvelopeExpirationPeriod | null;
    type EnvelopeReminderSettings = TEnvelopeReminderSettings | null;
    type TCssVarsSchema = TCssVars | null;

    type DocumentFormValues = TDocumentFormValues;
    type DocumentAuthOptions = TDocumentAuthOptions;
    type DocumentEmailSettings = TDocumentEmailSettings;
    type DocumentEmailSettingsNullable = TDocumentEmailSettings | null;

    type RecipientAuthOptions = TRecipientAuthOptions;

    type FieldMeta = TFieldMetaNotOptionalSchema;
    type EnvelopeContentMeta = TEnvelopeContentMeta;
    type DataContentMeta = TDataContentMeta;

    type EnvelopeAttachmentType = TEnvelopeAttachmentType;

    type DefaultRecipient = TDefaultRecipient;

    type AdminRuleDefinition = TAdminRuleDefinition;
    type AdminRuleContext = TAdminRuleContext;
    type AdminRuleActionRuns = TAdminRuleActionRuns;
    type AdminRuleTrigger = TAdminRuleTrigger;

    type AdminTagType = TAdminTagType;
  }
}
