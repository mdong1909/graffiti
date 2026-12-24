import { CheckboxValidationRules } from "@graffiti/shared/constants/advanced-field-settings.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import { toCheckboxCustomText } from "@graffiti/shared/utils/fields.ts";

import type { FieldTestData } from "./field-alignment-pdf";
import { signatureBase64Demo } from "./field-alignment-pdf";

const columnWidth = 20.1;
const fullColumnWidth = 75.8;
const rowHeight = 9.8;
const rowPadding = 1.8;

const alignmentGridStartX = 11.85;
const alignmentGridStartY = 15.07;

const calculatePosition = (row: number, column: number, width: "full" | "column" = "column") => {
  return {
    height: rowHeight,
    width: width === "full" ? fullColumnWidth : columnWidth,
    positionX: alignmentGridStartX + (column ?? 0) * columnWidth,
    positionY: alignmentGridStartY + row * (rowHeight + rowPadding),
  };
};

export const FIELD_META_TEST_FIELDS: Array<FieldTestData> = [
  /**
   * PAGE 2 Signature
   */
  {
    type: FieldType.SIGNATURE,
    fieldMeta: {
      type: "signature",
    },
    page: 2,
    ...calculatePosition(0, 0),
    customText: "",
    signature: signatureBase64Demo,
  },
  {
    type: FieldType.SIGNATURE,
    fieldMeta: {
      type: "signature",
    },
    page: 2,
    ...calculatePosition(1, 0),
    customText: "",
    signature: signatureBase64Demo,
  },
  {
    type: FieldType.SIGNATURE,
    fieldMeta: {
      type: "signature",
    },
    page: 2,
    ...calculatePosition(2, 0),
    customText: "",
    signature: "My Signature",
  },
  {
    type: FieldType.SIGNATURE,
    fieldMeta: {
      type: "signature",
    },
    page: 2,
    ...calculatePosition(3, 0),
    customText: "",
    signature: "My Signature super overflow maybe",
  },

  /**
   * PAGE 3 TEXT
   */
  {
    type: FieldType.TEXT,
    fieldMeta: {
      type: "text",
    },
    page: 3,
    ...calculatePosition(0, 0, "full"),
    customText: "Hello world, this is some random text that I have written here",
  },
  {
    type: FieldType.TEXT,
    fieldMeta: {
      type: "text",
    },
    page: 3,
    ...calculatePosition(1, 0),
    customText: "Some text that should overflow correctly",
  },
  {
    type: FieldType.TEXT,
    fieldMeta: {
      type: "text",
      placeholder: "Demo Placeholder",
    },
    page: 3,
    ...calculatePosition(3, 0),
    customText: "Input should have a placeholder text when clicked",
  },
  {
    type: FieldType.TEXT,
    fieldMeta: {
      type: "text",
      label: "Demo Label",
    },
    page: 3,
    ...calculatePosition(3, 1),
    customText: "Should have a label during editing and signing",
  },
  {
    type: FieldType.TEXT,
    fieldMeta: {
      type: "text",
      required: true,
    },
    page: 3,
    ...calculatePosition(4, 0),
    customText: "This is a required field",
  },
  /**
   * PAGE 6 CHECKBOX
   */
  {
    type: FieldType.CHECKBOX,
    fieldMeta: {
      direction: "horizontal",
      type: "checkbox",
      values: [
        { id: 1, value: "Option 1" },
        { id: 2, value: "Option 2" },
        { id: 2, value: "Option 3" },
        { id: 2, value: "Option 4" },
      ],
    },
    page: 6,
    ...calculatePosition(0, 0, "full"),
    customText: toCheckboxCustomText([0]),
  },
  {
    type: FieldType.CHECKBOX,
    fieldMeta: {
      direction: "vertical",
      type: "checkbox",
      mark: "x",
      values: [
        { id: 1, value: "Option 1" },
        { id: 2, value: "Option 2" },
        { id: 3, value: "Option 3" },
      ],
    },
    page: 6,
    ...calculatePosition(1, 0),
    customText: toCheckboxCustomText([1]),
  },
  {
    type: FieldType.CHECKBOX,
    fieldMeta: {
      direction: "vertical",
      type: "checkbox",
      required: true,
      values: [
        { id: 1, value: "Option 1" },
        { id: 2, value: "Option 2" },
      ],
    },
    page: 6,
    ...calculatePosition(2, 0),
    customText: toCheckboxCustomText([2]),
  },
  {
    type: FieldType.CHECKBOX,
    fieldMeta: {
      direction: "vertical",
      type: "checkbox",
      validationRule: CheckboxValidationRules.SELECT_AT_LEAST,
      validationLength: 2,
      values: [
        { id: 1, value: "Option 1" },
        { id: 2, value: "Option 2" },
        { id: 3, value: "Option 3" },
      ],
    },
    page: 6,
    ...calculatePosition(3, 0),
    customText: "",
  },
  {
    type: FieldType.CHECKBOX,
    fieldMeta: {
      direction: "vertical",
      type: "checkbox",
      validationRule: CheckboxValidationRules.SELECT_EXACTLY,
      validationLength: 2,
      values: [
        { id: 1, value: "Option 1" },
        { id: 2, value: "Option 2" },
        { id: 3, value: "Option 3" },
      ],
    },
    page: 6,
    ...calculatePosition(3, 1),
    customText: "",
  },
  {
    type: FieldType.CHECKBOX,
    fieldMeta: {
      direction: "vertical",
      type: "checkbox",
      validationRule: CheckboxValidationRules.SELECT_AT_MOST,
      validationLength: 2,
      values: [
        { id: 1, value: "Option 1" },
        { id: 2, value: "Option 2" },
        { id: 3, value: "Option 3" },
      ],
    },
    page: 6,
    ...calculatePosition(3, 2),
    customText: "",
  },
] as const;
