import type { TFieldMetaSchema } from "../types/field-meta.ts";
import { isOneOf } from "./one-of.ts";

type TFieldMeta = NonNullable<TFieldMetaSchema>;

/** Returns a field's meta when it is the meta of one of the given field types. */
export const getFieldMetaForType = <const TType extends TFieldMeta["type"]>(
  fieldMeta: TFieldMetaSchema | null | undefined,
  types: ReadonlyArray<TType>,
): Extract<TFieldMeta, { type: TType }> | undefined =>
  fieldMeta && hasType(fieldMeta, types) ? fieldMeta : undefined;

const hasType = <TType extends TFieldMeta["type"]>(
  fieldMeta: TFieldMeta,
  types: ReadonlyArray<TType>,
): fieldMeta is Extract<TFieldMeta, { type: TType }> => isOneOf(types, fieldMeta.type);
