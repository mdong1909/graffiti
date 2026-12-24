import { z } from "zod";

import { FieldType } from "../records/enums.ts";
import { FieldSchema } from "../records/rows.ts";
import {
  FIELD_SIGNATURE_META_DEFAULT_VALUES,
  ZCheckboxFieldMeta,
  ZDateFieldMeta,
  ZEmailFieldMeta,
  ZInitialsFieldMeta,
  ZNameFieldMeta,
  ZSignatureFieldMeta,
  ZTextFieldMeta,
} from "./field-meta.ts";

/**
 * The full field response schema.
 *
 * If you need to return something different, adjust this file to utilise the:
 * - ZFieldSchema
 * - ZFieldLiteSchema
 * - ZFieldManySchema
 *
 * Setup similar to:
 * - ./documents.ts
 * - ./templates.ts
 */
export const ZFieldSchema = FieldSchema.pick({
  envelopeId: true,
  envelopeItemId: true,
  type: true,
  id: true,
  recipientId: true,
  page: true,
  positionX: true,
  positionY: true,
  width: true,
  height: true,
  customText: true,
  inserted: true,
  fieldMeta: true,
});

export const ZFieldPageNumberSchema = z
  .number()
  .min(1)
  .describe("The page number the field will be on.");

export const ZClampedFieldPositionXSchema = z
  .number()
  .min(0)
  .max(100)
  .describe("The percentage based X coordinate where the field will be placed.");

export const ZClampedFieldPositionYSchema = z
  .number()
  .min(0)
  .max(100)
  .describe("The percentage based Y coordinate where the field will be placed.");

export const ZClampedFieldWidthSchema = z
  .number()
  .min(0)
  .max(100)
  .describe("The percentage based width of the field on the page.");

export const ZClampedFieldHeightSchema = z
  .number()
  .min(0)
  .max(100)
  .describe("The percentage based height of the field on the page.");

// ---------------------------------------------

const NumericStringSchema = z.preprocess(
  (val) => (typeof val === "number" ? String(val) : val),
  z.string(),
);

const BaseFieldSchemaUsingNumbers = ZFieldSchema.extend({
  positionX: NumericStringSchema,
  positionY: NumericStringSchema,
  width: NumericStringSchema,
  height: NumericStringSchema,
});

const ZFieldTextSchema = BaseFieldSchemaUsingNumbers.extend({
  type: z.literal(FieldType.TEXT),
  fieldMeta: ZTextFieldMeta,
});

export type TFieldText = z.infer<typeof ZFieldTextSchema>;

const ZFieldSignatureSchema = BaseFieldSchemaUsingNumbers.extend({
  type: z.literal(FieldType.SIGNATURE),
  fieldMeta: ZSignatureFieldMeta.catch(FIELD_SIGNATURE_META_DEFAULT_VALUES),
});

export type TFieldSignature = z.infer<typeof ZFieldSignatureSchema>;

const ZFieldInitialsSchema = BaseFieldSchemaUsingNumbers.extend({
  type: z.literal(FieldType.INITIALS),
  fieldMeta: ZInitialsFieldMeta,
});

export type TFieldInitials = z.infer<typeof ZFieldInitialsSchema>;

const ZFieldNameSchema = BaseFieldSchemaUsingNumbers.extend({
  type: z.literal(FieldType.NAME),
  fieldMeta: ZNameFieldMeta,
});

export type TFieldName = z.infer<typeof ZFieldNameSchema>;

const ZFieldEmailSchema = BaseFieldSchemaUsingNumbers.extend({
  type: z.literal(FieldType.EMAIL),
  fieldMeta: ZEmailFieldMeta,
});

export type TFieldEmail = z.infer<typeof ZFieldEmailSchema>;

const ZFieldDateSchema = BaseFieldSchemaUsingNumbers.extend({
  type: z.literal(FieldType.DATE),
  fieldMeta: ZDateFieldMeta,
});

const ZFieldCheckboxSchema = BaseFieldSchemaUsingNumbers.extend({
  type: z.literal(FieldType.CHECKBOX),
  fieldMeta: ZCheckboxFieldMeta,
});

/**
 * The full field schema which will enforce all types and meta fields.
 */
export const ZFullFieldSchema = z.discriminatedUnion("type", [
  ZFieldTextSchema,
  ZFieldSignatureSchema,
  ZFieldInitialsSchema,
  ZFieldNameSchema,
  ZFieldEmailSchema,
  ZFieldDateSchema,
  ZFieldCheckboxSchema,
]);
