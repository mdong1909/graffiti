import { FieldType } from "@graffiti/shared/records/enums.ts";

import type { FieldTestData } from "./field-alignment-pdf";

const SINGLE_LINE_HEIGHT = 1.75;
const MULTI_LINE_HEIGHT = 12;
const BOX_WIDTH = 35;
const START_X = 10;

/** Every page: fields with room for one line, below each other. */
const calculateSingleLinePosition = (row: number) => ({
  positionX: START_X,
  positionY: [15, 23, 31][row],
  width: BOX_WIDTH,
  height: SINGLE_LINE_HEIGHT,
});

/** Pages 1 and 2: fields with room for several lines, side by side. */
const calculateMultiLinePosition = (column: number) => ({
  positionX: [2.5, 35, 67.5][column],
  positionY: 45,
  width: 30,
  height: MULTI_LINE_HEIGHT,
});

/** Pages 3 and 4: fields with room for several lines, below each other. */
const calculateStackedMultiLinePosition = (row: number) => ({
  positionX: START_X,
  positionY: [45, 63, 81][row],
  width: BOX_WIDTH,
  height: MULTI_LINE_HEIGHT,
});

/**
 * Fields placed on `assets/field-overflow.pdf`, with a short, a medium and a long value for
 * each height. Dates, emails and signatures run past the field. Any other text is cropped to it.
 */
export const OVERFLOW_TEST_FIELDS: Array<FieldTestData> = [
  {
    type: FieldType.DATE,
    fieldMeta: { type: "date" },
    page: 1,
    ...calculateSingleLinePosition(0),
    customText: "Apr 16 2026",
  },
  {
    type: FieldType.DATE,
    fieldMeta: { type: "date" },
    page: 1,
    ...calculateSingleLinePosition(1),
    customText: "Wednesday, April 16, 2026 at 14:30:45 UTC",
  },
  {
    type: FieldType.DATE,
    fieldMeta: { type: "date" },
    page: 1,
    ...calculateSingleLinePosition(2),
    customText:
      "Wednesday, April 16, 2026 at 14:30:45.123 Coordinated Universal Time signed in Melbourne, Australia",
  },
  {
    type: FieldType.DATE,
    fieldMeta: { type: "date" },
    page: 1,
    ...calculateMultiLinePosition(0),
    customText: "Apr 16 2026",
  },
  {
    type: FieldType.DATE,
    fieldMeta: { type: "date" },
    page: 1,
    ...calculateMultiLinePosition(1),
    customText: "Wednesday, April 16, 2026 at 14:30:45 Coordinated Universal Time",
  },
  {
    type: FieldType.DATE,
    fieldMeta: { type: "date" },
    page: 1,
    ...calculateMultiLinePosition(2),
    customText:
      "Wednesday, April 16, 2026 at 14:30:45.123 Coordinated Universal Time signed in Melbourne, Australia. Count to 20, one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty",
  },
  {
    type: FieldType.EMAIL,
    fieldMeta: { type: "email" },
    page: 2,
    ...calculateSingleLinePosition(0),
    customText: "example@graffiti.test",
  },
  {
    type: FieldType.EMAIL,
    fieldMeta: { type: "email" },
    page: 2,
    ...calculateSingleLinePosition(1),
    customText: "example+medium-overflow-test@graffiti.test",
  },
  {
    type: FieldType.EMAIL,
    fieldMeta: { type: "email" },
    page: 2,
    ...calculateSingleLinePosition(2),
    customText:
      "example+maximum-overflow-testing-across-the-page-width-to-verify-text-extends-beyond-field@graffiti.test",
  },
  {
    type: FieldType.EMAIL,
    fieldMeta: { type: "email" },
    page: 2,
    ...calculateMultiLinePosition(0),
    customText: "example@graffiti.test",
  },
  {
    type: FieldType.EMAIL,
    fieldMeta: { type: "email" },
    page: 2,
    ...calculateMultiLinePosition(1),
    customText: "example+medium-wrapped-text@graffiti.test",
  },
  {
    type: FieldType.EMAIL,
    fieldMeta: { type: "email" },
    page: 2,
    ...calculateMultiLinePosition(2),
    customText:
      "example+this-is-an-extremely-long-email-address-that-is-designed-to-overflow-vertically-out-of-the-field-box-and-extend-well-beyond-the-bottom-of-the-page-to-verify-that-the-vertical-overflow-logic-correctly-handles-text-that-wraps@graffiti.test",
  },
  {
    type: FieldType.SIGNATURE,
    fieldMeta: { type: "signature" },
    page: 3,
    ...calculateSingleLinePosition(0),
    customText: "",
    signature: "John Doe",
  },
  {
    type: FieldType.SIGNATURE,
    fieldMeta: { type: "signature" },
    page: 3,
    ...calculateSingleLinePosition(1),
    customText: "",
    signature: "My Signature should overflow the field width",
  },
  {
    type: FieldType.SIGNATURE,
    fieldMeta: { type: "signature" },
    page: 3,
    ...calculateSingleLinePosition(2),
    customText: "",
    signature:
      "My Signature should overflow the full signature field width and continue across the page to verify text is no longer clipped by the box boundary",
  },
  {
    type: FieldType.SIGNATURE,
    fieldMeta: { type: "signature" },
    page: 3,
    ...calculateStackedMultiLinePosition(0),
    customText: "",
    signature: "John Doe",
  },
  {
    type: FieldType.SIGNATURE,
    fieldMeta: { type: "signature" },
    page: 3,
    ...calculateStackedMultiLinePosition(1),
    customText: "",
    signature: "My Signature wraps within the tall field",
  },
  {
    type: FieldType.SIGNATURE,
    fieldMeta: { type: "signature" },
    page: 3,
    ...calculateStackedMultiLinePosition(2),
    customText: "",
    signature:
      "Count to 40, one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty one twenty two twenty three twenty four twenty five twenty six twenty seven twenty eight twenty nine thirty thirty one thirty two thirty three thirty four thirty five thirty six thirty seven thirty eight thirty nine forty",
  },
  {
    type: FieldType.TEXT,
    fieldMeta: { type: "text" },
    page: 4,
    ...calculateSingleLinePosition(0),
    customText:
      "This text is much too long for the field it is placed in, so everything past the edges of the field is cropped instead of running across the rest of the page",
  },
  {
    type: FieldType.NAME,
    fieldMeta: { type: "name" },
    page: 4,
    ...calculateSingleLinePosition(1),
    customText:
      "This text is much too long for the field it is placed in, so everything past the edges of the field is cropped instead of running across the rest of the page",
  },
  {
    type: FieldType.TEXT,
    fieldMeta: { type: "text" },
    page: 4,
    ...calculateStackedMultiLinePosition(0),
    customText:
      "This text wraps onto more lines than the field has room for. This text wraps onto more lines than the field has room for. This text wraps onto more lines than the field has room for. This text wraps onto more lines than the field has room for. This text wraps onto more lines than the field has room for. This text wraps onto more lines than the field has room for. This text wraps onto more lines than the field has room for. This text wraps onto more lines than the field has room for. This text wraps onto more lines than the field has room for. This text wraps onto more lines than the field has room for. This text wraps onto more lines than the field has room for. This text wraps onto more lines than the field has room for. This text wraps onto more lines than the field has room for. This text wraps onto more lines than the field has room for.",
  },
];
