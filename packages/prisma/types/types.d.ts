import type {
  TAdminRuleActionRuns,
  TAdminRuleContext,
  TAdminRuleDefinition,
  TAdminRuleTrigger,
} from '@documenso/lib/types/admin-rules';
import type { TAdminTagType } from '@documenso/lib/types/admin-tags';

import type { TEnvelopeExpirationPeriod } from '@documenso/lib/constants/envelope-expiration';
import type { TEnvelopeReminderSettings } from '@documenso/lib/constants/envelope-reminder';
import type { TCscSessionItems } from '@documenso/lib/types/csc-session';
import type { TCssVarsSchema as TCssVars } from '@documenso/lib/types/css-vars';
import type { TDataContentMeta } from '@documenso/lib/types/data-content-meta';
import type { TDefaultRecipient } from '@documenso/lib/types/default-recipients';
import type { TDocumentAuthOptions, TRecipientAuthOptions } from '@documenso/lib/types/document-auth';
import type { TDocumentEmailSettings } from '@documenso/lib/types/document-email';
import type { TDocumentFormValues } from '@documenso/lib/types/document-form-values';
import type { TEnvelopeAttachmentType } from '@documenso/lib/types/envelope-attachment';
import type { TEnvelopeContentMeta } from '@documenso/lib/types/envelope-content-meta';
import type { TFieldMetaNotOptionalSchema } from '@documenso/lib/types/field-meta';
import type { TClaimFlags, TRateLimitArray } from '@documenso/lib/types/subscription';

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
