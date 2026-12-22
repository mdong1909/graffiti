import type { TFieldMetaSchema } from "../types/field-meta.ts";

type TFieldMeta = NonNullable<TFieldMetaSchema>;

/**
 * Returns a field's meta typed for the given field type.
 *
 * This trusts the field's type instead of checking `fieldMeta.type`: no migration backfilled the
 * discriminator, so older rows can carry meta without it, and checking it would drop their
 * settings in the editor and in rendered PDFs.
 */
export const getFieldMetaForType = <TType extends TFieldMeta["type"]>(
  fieldMeta: TFieldMetaSchema | null | undefined,
  _type: TType | ReadonlyArray<TType>,
): Extract<TFieldMeta, { type: TType }> | undefined => {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- See above.
  return (fieldMeta ?? undefined) as Extract<TFieldMeta, { type: TType }> | undefined;
};
