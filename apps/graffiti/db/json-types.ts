import type { TEnvelopeExpirationPeriod } from "@graffiti/shared/constants/envelope-expiration.ts";
import type { TEnvelopeReminderSettings } from "@graffiti/shared/constants/envelope-reminder.ts";
import type { TCscSessionItems } from "@graffiti/shared/types/csc-session.ts";
import type { TDataContentMeta } from "@graffiti/shared/types/data-content-meta.ts";
import type { TDefaultRecipient } from "@graffiti/shared/types/default-recipients.ts";
import type {
  TDocumentAuthOptions,
  TRecipientAuthOptions,
} from "@graffiti/shared/types/document-auth.ts";
import type { TDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import type { TDocumentFormValues } from "@graffiti/shared/types/document-form-values.ts";
import type { TEnvelopeContentMeta } from "@graffiti/shared/types/envelope-content-meta.ts";
import type { TFieldMetaNotOptionalSchema } from "@graffiti/shared/types/field-meta.ts";

export type CscSessionItems = TCscSessionItems;

// Nullable columns: including null lets app code write null, which stores as DB NULL.
export type EnvelopeExpirationPeriod = TEnvelopeExpirationPeriod | null;
export type EnvelopeReminderSettings = TEnvelopeReminderSettings | null;

export type DocumentFormValues = TDocumentFormValues;
export type DocumentAuthOptions = TDocumentAuthOptions;
export type DocumentEmailSettings = TDocumentEmailSettings;

export type RecipientAuthOptions = TRecipientAuthOptions;

export type FieldMeta = TFieldMetaNotOptionalSchema;
export type EnvelopeContentMeta = TEnvelopeContentMeta;
export type DataContentMeta = TDataContentMeta;

export type DefaultRecipient = TDefaultRecipient;
