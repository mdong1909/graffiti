import fs from "node:fs";
import path from "node:path";

import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { TFieldAndMetaInput } from "@graffiti/shared/types/field-meta.ts";
import { toCheckboxCustomText } from "@graffiti/shared/utils/fields.ts";

export type FieldTestData = TFieldAndMetaInput & {
  page: number;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  customText: string;
  signature?: string;
};

export const signatureBase64Demo = `data:image/png;base64,${fs.readFileSync(
  path.join(import.meta.dirname, "../../../packages/assets/", "logo_icon.png"),
  "base64",
)}`;

const columnWidth = 19.125;
const fullColumnWidth = 57.37499999999998;
const rowHeight = 6.7;
const rowPadding = 0;

const calculatePositionPageOne = (
  row: number,
  column: number,
  width: "full" | "column" = "column",
) => {
  const alignmentGridStartX = 31;
  const alignmentGridStartY = 19;

  return {
    height: rowHeight,
    width: width === "full" ? fullColumnWidth : columnWidth,
    positionX: alignmentGridStartX + (column ?? 0) * columnWidth,
    positionY: alignmentGridStartY + row * (rowHeight + rowPadding),
  };
};

export const ALIGNMENT_TEST_FIELDS: Array<FieldTestData> = [
  /**
   * Row 1 EMAIL
   */
  {
    type: FieldType.EMAIL,
    fieldMeta: {
      fontSize: 10,
      type: "email",
    },
    page: 1,
    ...calculatePositionPageOne(0, 0),
    customText: "admin@graffiti.test",
  },
  {
    type: FieldType.EMAIL,
    fieldMeta: {
      type: "email",
    },
    page: 1,
    ...calculatePositionPageOne(0, 1),
    customText: "admin@graffiti.test",
  },
  {
    type: FieldType.EMAIL,
    fieldMeta: {
      fontSize: 20,
      type: "email",
    },
    page: 1,
    ...calculatePositionPageOne(0, 2),
    customText: "admin@graffiti.test",
  },
  /**
   * Row 2 NAME
   */
  {
    type: FieldType.NAME,
    fieldMeta: {
      fontSize: 10,
      type: "name",
    },
    page: 1,
    ...calculatePositionPageOne(1, 0),
    customText: "John Doe",
  },
  {
    type: FieldType.NAME,
    fieldMeta: {
      type: "name",
    },
    page: 1,
    ...calculatePositionPageOne(1, 1),
    customText: "John Doe",
  },
  {
    type: FieldType.NAME,
    fieldMeta: {
      fontSize: 20,
      type: "name",
    },
    page: 1,
    ...calculatePositionPageOne(1, 2),
    customText: "John Doe",
  },
  /**
   * Row 3 DATE
   */
  {
    type: FieldType.DATE,
    fieldMeta: {
      fontSize: 10,
      type: "date",
    },
    page: 1,
    ...calculatePositionPageOne(2, 0),
    customText: "123456789",
  },
  {
    type: FieldType.DATE,
    fieldMeta: {
      type: "date",
    },
    page: 1,
    ...calculatePositionPageOne(2, 1),
    customText: "123456789",
  },
  {
    type: FieldType.DATE,
    fieldMeta: {
      fontSize: 20,
      type: "date",
    },
    page: 1,
    ...calculatePositionPageOne(2, 2),
    customText: "123456789",
  },
  /**
   * Row 4 TEXT
   */
  {
    type: FieldType.TEXT,
    fieldMeta: {
      fontSize: 10,
      type: "text",
    },
    page: 1,
    ...calculatePositionPageOne(3, 0),
    customText: "123456789",
  },
  {
    type: FieldType.TEXT,
    fieldMeta: {
      type: "text",
    },
    page: 1,
    ...calculatePositionPageOne(3, 1),
    customText: "123456789",
  },
  {
    type: FieldType.TEXT,
    fieldMeta: {
      fontSize: 20,
      type: "text",
    },
    page: 1,
    ...calculatePositionPageOne(3, 2),
    customText: "123456789",
  },
  /**
   * Row 6 Initials
   */
  {
    type: FieldType.INITIALS,
    fieldMeta: {
      fontSize: 10,
      type: "initials",
    },
    page: 1,
    ...calculatePositionPageOne(5, 0),
    customText: "JD",
  },
  {
    type: FieldType.INITIALS,
    fieldMeta: {
      type: "initials",
    },
    page: 1,
    ...calculatePositionPageOne(5, 1),
    customText: "JD",
  },
  {
    type: FieldType.INITIALS,
    fieldMeta: {
      fontSize: 20,
      type: "initials",
    },
    page: 1,
    ...calculatePositionPageOne(5, 2),
    customText: "JD",
  },
  /**
   * Row 8 Checkbox
   */
  {
    type: FieldType.CHECKBOX,
    fieldMeta: {
      fontSize: 10,
      direction: "vertical",
      type: "checkbox",
      values: [
        { id: 1, value: "Option 1" },
        { id: 2, value: "Option 2" },
      ],
    },
    page: 1,
    ...calculatePositionPageOne(7, 0),
    customText: toCheckboxCustomText([0]),
  },
  {
    type: FieldType.CHECKBOX,
    fieldMeta: {
      direction: "vertical",
      type: "checkbox",
      values: [
        { id: 1, value: "Option 1" },
        { id: 2, value: "Option 2" },
      ],
    },
    page: 1,
    ...calculatePositionPageOne(7, 1),
    customText: "",
  },
  {
    type: FieldType.CHECKBOX,
    fieldMeta: {
      fontSize: 20,
      direction: "horizontal",
      type: "checkbox",
      values: [
        { id: 1, value: "Option 1" },
        { id: 2, value: "Option 2" },
      ],
    },
    page: 1,
    ...calculatePositionPageOne(7, 2),
    customText: toCheckboxCustomText([1]),
  },
  /**
   * Row 9 Signature
   */
  {
    type: FieldType.SIGNATURE,
    fieldMeta: {
      fontSize: 10,
      type: "signature",
    },
    page: 1,
    ...calculatePositionPageOne(9, 0),
    customText: "",
    signature: "My Signature",
  },
  {
    type: FieldType.SIGNATURE,
    fieldMeta: {
      type: "signature",
    },
    page: 1,
    ...calculatePositionPageOne(9, 1),
    customText: "",
    signature: "My Signature",
  },
  {
    type: FieldType.SIGNATURE,
    fieldMeta: {
      fontSize: 20,
      type: "signature",
    },
    page: 1,
    ...calculatePositionPageOne(9, 2),
    customText: "",
    signature: "My Signature",
  },
  /**
   * @@@@@@@@@@@@@@@@@@@@@@@
   *
   * PAGE 2
   *
   * @@@@@@@@@@@@@@@@@@@@@@@
   */
  // TEXT GRID ROW 1
];
