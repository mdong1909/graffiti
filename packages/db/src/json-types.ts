import type { TEnvelopeExpirationPeriod } from '@graffiti/lib/constants/envelope-expiration';
import type { TEnvelopeReminderSettings } from '@graffiti/lib/constants/envelope-reminder';
import type {
  TAdminRuleActionRuns,
  TAdminRuleContext,
  TAdminRuleDefinition,
  TAdminRuleTrigger,
} from '@graffiti/lib/types/admin-rules';
import type { TAdminTagType } from '@graffiti/lib/types/admin-tags';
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

export type ClaimFlags = TClaimFlags;
export type RateLimitArray = TRateLimitArray;

export type CscSessionItems = TCscSessionItems;

// Nullable columns: including null lets app code write null, which Prisma stores as DB NULL.
export type EnvelopeExpirationPeriod = TEnvelopeExpirationPeriod | null;
export type EnvelopeReminderSettings = TEnvelopeReminderSettings | null;
export type TCssVarsSchema = TCssVars | null;

export type DocumentFormValues = TDocumentFormValues;
export type DocumentAuthOptions = TDocumentAuthOptions;
export type DocumentEmailSettings = TDocumentEmailSettings;
export type DocumentEmailSettingsNullable = TDocumentEmailSettings | null;

export type RecipientAuthOptions = TRecipientAuthOptions;

export type FieldMeta = TFieldMetaNotOptionalSchema;
export type EnvelopeContentMeta = TEnvelopeContentMeta;
export type DataContentMeta = TDataContentMeta;

export type EnvelopeAttachmentType = TEnvelopeAttachmentType;

export type DefaultRecipient = TDefaultRecipient;

export type AdminRuleDefinition = TAdminRuleDefinition;
export type AdminRuleContext = TAdminRuleContext;
export type AdminRuleActionRuns = TAdminRuleActionRuns;
export type AdminRuleTrigger = TAdminRuleTrigger;

export type AdminTagType = TAdminTagType;
