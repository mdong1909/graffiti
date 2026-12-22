import { describe, expect, it } from "vite-plus/test";

import { AppError } from "../errors/app-error.ts";
import { FieldType } from "../records/enums.ts";
import type { Field } from "../records/rows.ts";
import type { TCheckboxFieldMeta, TRadioFieldMeta } from "../types/field-meta.ts";
import {
  extractGroupedCheckboxInsertionValues,
  extractGroupedRadioInsertionValues,
} from "./envelope-signing.ts";

const createField = (overrides: Partial<Field> & Pick<Field, "id" | "type">): Field => ({
  envelopeId: "envelope_1",
  envelopeItemId: "item_1",
  recipientId: 1,
  page: 1,
  positionX: "0",
  positionY: "0",
  width: "10",
  height: "10",
  customText: "",
  inserted: false,
  fieldMeta: null,
  groupId: "g",
  externalId: null,
  ...overrides,
});

const radioMeta = (values: Array<string>): TRadioFieldMeta => ({
  type: "radio",
  direction: "vertical",
  values: values.map((value, index) => ({ id: index + 1, checked: false, value })),
});

const checkboxMeta = (
  values: Array<string>,
  overrides: Partial<TCheckboxFieldMeta> = {},
): TCheckboxFieldMeta => ({
  type: "checkbox",
  direction: "vertical",
  values: values.map((value, index) => ({ id: index + 1, checked: false, value })),
  ...overrides,
});

describe("extractGroupedRadioInsertionValues", () => {
  const fields = [
    createField({ id: "field_1", type: FieldType.RADIO, fieldMeta: radioMeta(["A", "B"]) }),
    createField({
      id: "field_2",
      type: FieldType.RADIO,
      fieldMeta: radioMeta(["C"]),
      customText: "0",
      inserted: true,
    }),
  ];

  it("selects the option on the clicked field and clears every other field", () => {
    const result = extractGroupedRadioInsertionValues({
      fields,
      selectedFieldId: "field_1",
      selectedIndex: 1,
    });

    expect(result).toEqual([
      { fieldId: "field_1", customText: "1", inserted: true },
      { fieldId: "field_2", customText: "", inserted: true },
    ]);
  });

  it("uninserts the whole group when the selection is cleared", () => {
    const result = extractGroupedRadioInsertionValues({
      fields,
      selectedFieldId: "field_2",
      selectedIndex: null,
    });

    expect(result).toEqual([
      { fieldId: "field_1", customText: "", inserted: false },
      { fieldId: "field_2", customText: "", inserted: false },
    ]);
  });

  it("rejects an option index that does not exist on the clicked field", () => {
    expect(() =>
      extractGroupedRadioInsertionValues({ fields, selectedFieldId: "field_2", selectedIndex: 3 }),
    ).toThrow(AppError);
  });

  it("rejects a field that is not part of the group", () => {
    expect(() =>
      extractGroupedRadioInsertionValues({ fields, selectedFieldId: "field_99", selectedIndex: 0 }),
    ).toThrow(AppError);
  });
});

describe("extractGroupedCheckboxInsertionValues", () => {
  const rule = { validationRule: "Select at least", validationLength: 2 };

  const fields = [
    createField({
      id: "field_1",
      type: FieldType.CHECKBOX,
      fieldMeta: checkboxMeta(["A", "B"], rule),
    }),
    createField({
      id: "field_2",
      type: FieldType.CHECKBOX,
      fieldMeta: checkboxMeta(["C"], rule),
      customText: "[0]",
      inserted: true,
    }),
  ];

  it("keeps the selection of the other fields in the group", () => {
    const result = extractGroupedCheckboxInsertionValues({
      fields,
      selectedFieldId: "field_1",
      selectedIndices: [1],
    });

    expect(result).toEqual([
      { fieldId: "field_1", customText: "[1]", inserted: true },
      { fieldId: "field_2", customText: "[0]", inserted: true },
    ]);
  });

  it("does not enforce the validation rule at sign time", () => {
    const unansweredFields = fields.map((field) => ({ ...field, customText: "", inserted: false }));

    // One option across the group breaks "at least 2", which is enforced when the
    // recipient completes the document instead.
    const result = extractGroupedCheckboxInsertionValues({
      fields: unansweredFields,
      selectedFieldId: "field_1",
      selectedIndices: [1],
    });

    expect(result).toEqual([
      { fieldId: "field_1", customText: "[1]", inserted: true },
      { fieldId: "field_2", customText: "", inserted: true },
    ]);
  });

  it("uninserts the whole group when no options remain selected", () => {
    const result = extractGroupedCheckboxInsertionValues({
      fields,
      selectedFieldId: "field_2",
      selectedIndices: [],
    });

    expect(result).toEqual([
      { fieldId: "field_1", customText: "", inserted: false },
      { fieldId: "field_2", customText: "", inserted: false },
    ]);
  });

  it("rejects option indices that do not exist on the selected field", () => {
    expect(() =>
      extractGroupedCheckboxInsertionValues({
        fields,
        selectedFieldId: "field_2",
        selectedIndices: [5],
      }),
    ).toThrow(AppError);
  });

  it("rejects a field that is not part of the group", () => {
    expect(() =>
      extractGroupedCheckboxInsertionValues({
        fields,
        selectedFieldId: "field_99",
        selectedIndices: [0],
      }),
    ).toThrow(AppError);
  });
});
