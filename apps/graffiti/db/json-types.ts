import type { TCscSessionItems } from "@graffiti/shared/types/csc-session.ts";
import type { TDefaultRecipient } from "@graffiti/shared/types/default-recipients.ts";
import type {
  TDocumentAuthOptions,
  TRecipientAuthOptions,
} from "@graffiti/shared/types/document-auth.ts";
import type { TDocumentFormValues } from "@graffiti/shared/types/document-form-values.ts";
import type { TFieldMetaNotOptionalSchema } from "@graffiti/shared/types/field-meta.ts";

export type CscSessionItems = TCscSessionItems;

export type DocumentFormValues = TDocumentFormValues;
export type DocumentAuthOptions = TDocumentAuthOptions;

export type RecipientAuthOptions = TRecipientAuthOptions;

export type FieldMeta = TFieldMetaNotOptionalSchema;

export type DefaultRecipient = TDefaultRecipient;
