import { describe, expect, it } from "vite-plus/test";

import { FieldType } from "../records/enums.ts";
import type { Field } from "../records/rows.ts";
import type { TCheckboxFieldMeta, TTextFieldMeta } from "../types/field-meta.ts";
import { getPendingFields, getRemainingFields, hasIncompleteFields } from "./signing-items.ts";

const createField = (overrides: Partial<Field> & Pick<Field, "id" | "type">): Field => ({
  envelopeId: "envelope_1",
  envelopeItemId: "item_1",
  recipientId: 1,
  page: 1,
  positionX: "0",
  positionY: overrides.id.replace("field_", ""),
  width: "10",
  height: "10",
  customText: "",
  inserted: false,
  fieldMeta: null,
  ...overrides,
});

const textMeta = (required: boolean): TTextFieldMeta => ({ type: "text", required });

const checkboxMeta = (
  values: Array<string>,
  overrides: Partial<TCheckboxFieldMeta> = {},
): TCheckboxFieldMeta => ({
  type: "checkbox",
  direction: "vertical",
  values: values.map((value, index) => ({ id: index + 1, value })),
  ...overrides,
});

const atLeastTwo = { validationRule: "Select at least", validationLength: 2 };

const checkbox = (
  id: string,
  customText: string | null,
  values: Array<string>,
  overrides: Partial<TCheckboxFieldMeta> = atLeastTwo,
) =>
  createField({
    id,
    type: FieldType.CHECKBOX,
    inserted: customText !== null,
    customText: customText ?? "",
    fieldMeta: checkboxMeta(values, overrides),
  });

const idsOf = (fields: Array<Field>) => getPendingFields(fields).map(({ field }) => field.id);

const signatureOn = (id: string, envelopeItemId: string, page: number, positionY: string) =>
  createField({ id, type: FieldType.SIGNATURE, envelopeItemId, page, positionY });

describe("getPendingFields", () => {
  it("includes required fields which are not inserted", () => {
    const fields = [
      createField({ id: "field_1", type: FieldType.TEXT, fieldMeta: textMeta(true) }),
      createField({ id: "field_2", type: FieldType.TEXT, fieldMeta: textMeta(false) }),
      createField({ id: "field_3", type: FieldType.SIGNATURE }),
      createField({ id: "field_4", type: FieldType.SIGNATURE, inserted: true }),
    ];

    expect(idsOf(fields)).toEqual(["field_1", "field_3"]);
  });

  it("orders fields by file, then page, then position", () => {
    const fields = [
      signatureOn("field_1", "item_2", 1, "1"),
      signatureOn("field_2", "item_1", 3, "9"),
      signatureOn("field_3", "item_1", 3, "2"),
      signatureOn("field_4", "item_1", 1, "50"),
    ];

    const envelopeItems = [
      { id: "item_2", order: 2 },
      { id: "item_1", order: 1 },
    ];

    expect(getPendingFields(fields, envelopeItems).map(({ field }) => field.id)).toEqual([
      "field_4",
      "field_3",
      "field_2",
      "field_1",
    ]);
  });

  it("includes an inserted checkbox which breaks its rule, optional or not", () => {
    const field = checkbox("field_1", "[0]", ["A", "B", "C"], { ...atLeastTwo, required: false });

    expect(getPendingFields([field])).toEqual([
      {
        field,
        validationError: {
          type: "CHECKBOX_LENGTH",
          validationRule: ">=",
          validationLength: 2,
          selectedCount: 1,
        },
      },
    ]);
  });

  it("skips an optional checkbox which has not been inserted", () => {
    expect(idsOf([checkbox("field_1", null, ["A", "B"])])).toEqual([]);
  });

  it("counts an option selected twice as one selection", () => {
    const [pending] = getPendingFields([checkbox("field_1", "[0,0]", ["A", "B"])]);

    expect(pending.validationError?.selectedCount).toBe(1);
  });

  it("passes a checkbox which satisfies its rule", () => {
    expect(idsOf([checkbox("field_1", "[0,1]", ["A", "B"])])).toEqual([]);
  });
});

describe("hasIncompleteFields", () => {
  it("treats an inserted checkbox that breaks its rule as incomplete", () => {
    expect(hasIncompleteFields([checkbox("field_1", "[0]", ["A", "B"])])).toBe(true);
    expect(hasIncompleteFields([checkbox("field_1", "[0,1]", ["A", "B"])])).toBe(false);
  });
});

describe("getRemainingFields", () => {
  it("counts optional empty fields and broken rules", () => {
    const fields = [
      createField({ id: "field_1", type: FieldType.TEXT, fieldMeta: textMeta(false) }),
      checkbox("field_2", "[0]", ["A", "B"]),
      checkbox("field_3", "[0,1]", ["A", "B"]),
    ];

    expect(getRemainingFields(fields).map(({ id }) => id)).toEqual(["field_1", "field_2"]);
  });
});
