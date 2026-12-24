import { z } from "zod";

import { DEFAULT_SIGNATURE_TEXT_FONT_SIZE } from "../constants/pdf.ts";
import { FieldType } from "../records/enums.ts";

export const FIELD_MIN_LINE_HEIGHT = 1;
export const FIELD_MAX_LINE_HEIGHT = 10;

export const FIELD_MIN_LETTER_SPACING = 0;
export const FIELD_MAX_LETTER_SPACING = 100;

export const DEFAULT_FIELD_FONT_SIZE = 12;
export const DEFAULT_HANDWRITING_INITIALS_FONT_SIZE = 18;

/**
 * Metas of the field types rendered by the generic text field renderer. Keep in sync with
 * the generic text field branch in `renderField`.
 */
export type GenericTextFieldTypeMetas =
  | TInitialsFieldMeta
  | TNameFieldMeta
  | TEmailFieldMeta
  | TDateFieldMeta
  | TTextFieldMeta;

export const resolveFieldFontSize = (fieldMeta?: GenericTextFieldTypeMetas | null): number => {
  if (fieldMeta?.fontSize !== undefined) {
    return fieldMeta.fontSize;
  }

  if (fieldMeta?.type === "initials" && fieldMeta.fontFamily === "handwriting") {
    return DEFAULT_HANDWRITING_INITIALS_FONT_SIZE;
  }

  return DEFAULT_FIELD_FONT_SIZE;
};

const ZFieldMetaFontFamily = z
  .enum(["sans-serif", "handwriting"])
  .describe("The font family of the text, handwriting uses a cursive font.");

const ZBaseFieldMeta = z.object({
  label: z.string().optional(),
  placeholder: z.string().optional(),
  required: z.boolean().optional(),
  fontSize: z.number().min(8).max(96).optional(),
});

export const ZInitialsFieldMeta = ZBaseFieldMeta.extend({
  type: z.literal("initials"),
  fontFamily: ZFieldMetaFontFamily.optional(),
});

export type TInitialsFieldMeta = z.infer<typeof ZInitialsFieldMeta>;

export const ZNameFieldMeta = ZBaseFieldMeta.extend({
  type: z.literal("name"),
});

export type TNameFieldMeta = z.infer<typeof ZNameFieldMeta>;

export const ZEmailFieldMeta = ZBaseFieldMeta.extend({
  type: z.literal("email"),
});

export type TEmailFieldMeta = z.infer<typeof ZEmailFieldMeta>;

export const ZDateFieldMeta = ZBaseFieldMeta.extend({
  type: z.literal("date"),
});

export type TDateFieldMeta = z.infer<typeof ZDateFieldMeta>;

export const ZTextFieldMeta = ZBaseFieldMeta.extend({
  type: z.literal("text"),
});

export type TTextFieldMeta = z.infer<typeof ZTextFieldMeta>;

const ZHideOptionLabels = z
  .boolean()
  .nullish()
  .describe("Whether to hide the text next to each option when rendering the field.");

const ZCheckboxMark = z.enum(["check", "x"]);

export type TCheckboxMark = z.infer<typeof ZCheckboxMark>;

export const DEFAULT_CHECKBOX_MARK: TCheckboxMark = "check";

export const ZCheckboxFieldMeta = ZBaseFieldMeta.extend({
  type: z.literal("checkbox"),
  hideLabel: ZHideOptionLabels,
  values: z
    .array(
      z.object({
        id: z.number(),
        value: z.string(),
      }),
    )
    .optional(),
  mark: ZCheckboxMark.optional().describe("How a ticked option is drawn. A check mark if omitted."),
  validationRule: z.string().optional(),
  validationLength: z.number().optional(),
  direction: z.enum(["vertical", "horizontal"]).optional().default("vertical"),
});

export type TCheckboxFieldMeta = z.infer<typeof ZCheckboxFieldMeta>;

export const ZSignatureFieldMeta = ZBaseFieldMeta.extend({
  type: z.literal("signature"),
});

export type TSignatureFieldMeta = z.infer<typeof ZSignatureFieldMeta>;

export const ZFieldMetaNotOptionalSchema = z.discriminatedUnion("type", [
  ZSignatureFieldMeta,
  ZInitialsFieldMeta,
  ZNameFieldMeta,
  ZEmailFieldMeta,
  ZDateFieldMeta,
  ZTextFieldMeta,
  ZCheckboxFieldMeta,
]);

export type TFieldMetaNotOptionalSchema = z.infer<typeof ZFieldMetaNotOptionalSchema>;

export const ZFieldMetaSchema = z
  .union([
    // Handles an empty object being provided as fieldMeta.
    z
      .object({})
      .strict()
      .transform(() => undefined),
    ZFieldMetaNotOptionalSchema,
  ])
  .optional();

export type TFieldMetaSchema = z.infer<typeof ZFieldMetaSchema>;

export const ZFieldAndMetaSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal(FieldType.SIGNATURE),
    fieldMeta: ZSignatureFieldMeta.optional(),
  }),
  z.object({
    type: z.literal(FieldType.FREE_SIGNATURE),
    fieldMeta: z.undefined(),
  }),
  z.object({
    type: z.literal(FieldType.INITIALS),
    fieldMeta: ZInitialsFieldMeta.optional(),
  }),
  z.object({
    type: z.literal(FieldType.NAME),
    fieldMeta: ZNameFieldMeta.optional(),
  }),
  z.object({
    type: z.literal(FieldType.EMAIL),
    fieldMeta: ZEmailFieldMeta.optional(),
  }),
  z.object({
    type: z.literal(FieldType.DATE),
    fieldMeta: ZDateFieldMeta.optional(),
  }),
  z.object({
    type: z.literal(FieldType.TEXT),
    fieldMeta: ZTextFieldMeta.optional(),
  }),
  z.object({
    type: z.literal(FieldType.CHECKBOX),
    fieldMeta: ZCheckboxFieldMeta.optional(),
  }),
]);

export type TFieldAndMeta = z.infer<typeof ZFieldAndMetaSchema>;
export type TFieldAndMetaInput = z.input<typeof ZFieldAndMetaSchema>;

export const FIELD_DATE_META_DEFAULT_VALUES: TDateFieldMeta = {
  type: "date",
  fontSize: DEFAULT_FIELD_FONT_SIZE,
};

export const FIELD_TEXT_META_DEFAULT_VALUES: TTextFieldMeta = {
  type: "text",
  fontSize: DEFAULT_FIELD_FONT_SIZE,
  label: "",
  placeholder: "",
  required: false,
};

export const FIELD_INITIALS_META_DEFAULT_VALUES: TInitialsFieldMeta = {
  type: "initials",
  fontSize: DEFAULT_FIELD_FONT_SIZE,
};

export const FIELD_NAME_META_DEFAULT_VALUES: TNameFieldMeta = {
  type: "name",
  fontSize: DEFAULT_FIELD_FONT_SIZE,
};

export const FIELD_EMAIL_META_DEFAULT_VALUES: TEmailFieldMeta = {
  type: "email",
  fontSize: DEFAULT_FIELD_FONT_SIZE,
};

export const FIELD_CHECKBOX_META_DEFAULT_VALUES: TCheckboxFieldMeta = {
  type: "checkbox",
  fontSize: DEFAULT_FIELD_FONT_SIZE,
  values: [{ id: 1, value: "" }],
  mark: DEFAULT_CHECKBOX_MARK,
  validationRule: "",
  validationLength: 0,
  required: false,
  direction: "vertical",
};

export const FIELD_SIGNATURE_META_DEFAULT_VALUES: TSignatureFieldMeta = {
  type: "signature",
  fontSize: DEFAULT_SIGNATURE_TEXT_FONT_SIZE,
};

export const FIELD_META_DEFAULT_VALUES: Record<FieldType, TFieldMetaSchema> = {
  [FieldType.SIGNATURE]: FIELD_SIGNATURE_META_DEFAULT_VALUES,
  [FieldType.FREE_SIGNATURE]: undefined,
  [FieldType.INITIALS]: FIELD_INITIALS_META_DEFAULT_VALUES,
  [FieldType.NAME]: FIELD_NAME_META_DEFAULT_VALUES,
  [FieldType.EMAIL]: FIELD_EMAIL_META_DEFAULT_VALUES,
  [FieldType.DATE]: FIELD_DATE_META_DEFAULT_VALUES,
  [FieldType.TEXT]: FIELD_TEXT_META_DEFAULT_VALUES,
  [FieldType.CHECKBOX]: FIELD_CHECKBOX_META_DEFAULT_VALUES,
} as const;

export const ZEnvelopeFieldAndMetaSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal(FieldType.SIGNATURE),
    fieldMeta: ZSignatureFieldMeta.optional().default(FIELD_SIGNATURE_META_DEFAULT_VALUES),
  }),
  z.object({
    type: z.literal(FieldType.FREE_SIGNATURE),
    fieldMeta: z.undefined(),
  }),
  z.object({
    type: z.literal(FieldType.INITIALS),
    fieldMeta: ZInitialsFieldMeta.optional().default(FIELD_INITIALS_META_DEFAULT_VALUES),
  }),
  z.object({
    type: z.literal(FieldType.NAME),
    fieldMeta: ZNameFieldMeta.optional().default(FIELD_NAME_META_DEFAULT_VALUES),
  }),
  z.object({
    type: z.literal(FieldType.EMAIL),
    fieldMeta: ZEmailFieldMeta.optional().default(FIELD_EMAIL_META_DEFAULT_VALUES),
  }),
  z.object({
    type: z.literal(FieldType.DATE),
    fieldMeta: ZDateFieldMeta.optional().default(FIELD_DATE_META_DEFAULT_VALUES),
  }),
  z.object({
    type: z.literal(FieldType.TEXT),
    fieldMeta: ZTextFieldMeta.optional().default(FIELD_TEXT_META_DEFAULT_VALUES),
  }),
  z.object({
    type: z.literal(FieldType.CHECKBOX),
    fieldMeta: ZCheckboxFieldMeta.optional().default(FIELD_CHECKBOX_META_DEFAULT_VALUES),
  }),
]);
