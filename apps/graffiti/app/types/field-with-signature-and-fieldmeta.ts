import type { Field, Signature } from '@graffiti/db/types';
import type { TFieldMetaSchema as FieldMeta } from '@graffiti/lib/types/field-meta';

export type FieldWithSignatureAndFieldMeta = Field & {
  signature?: Signature | null;
  fieldMeta: FieldMeta | null;
};
