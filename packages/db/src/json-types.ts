import type { TEnvelopeExpirationPeriod } from "@graffiti/lib/constants/envelope-expiration";
import type { TEnvelopeReminderSettings } from "@graffiti/lib/constants/envelope-reminder";
import type { TCscSessionItems } from "@graffiti/lib/types/csc-session";
import type { TDataContentMeta } from "@graffiti/lib/types/data-content-meta";
import type { TDefaultRecipient } from "@graffiti/lib/types/default-recipients";
import type {
  TDocumentAuthOptions,
  TRecipientAuthOptions,
} from "@graffiti/lib/types/document-auth";
import type { TDocumentEmailSettings } from "@graffiti/lib/types/document-email";
import type { TDocumentFormValues } from "@graffiti/lib/types/document-form-values";
import type { TEnvelopeContentMeta } from "@graffiti/lib/types/envelope-content-meta";
import type { TFieldMetaNotOptionalSchema } from "@graffiti/lib/types/field-meta";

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
