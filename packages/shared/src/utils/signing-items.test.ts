import { describe, expect, it } from "vite-plus/test";

import { FieldType } from "../records/enums.ts";
import type { Field } from "../records/rows.ts";
import type { TCheckboxFieldMeta, TTextFieldMeta } from "../types/field-meta.ts";
import {
  getPendingFields,
  getRemainingFields,
  hasIncompleteFields,
  isFinishedBySave,
} from "./signing-items.ts";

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

const signatureOn = (id: string, page: number, positionY: string) =>
  createField({ id, type: FieldType.SIGNATURE, page, positionY });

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

  it("orders fields by page, then position", () => {
    const fields = [
      signatureOn("field_1", 3, "9"),
      signatureOn("field_2", 3, "2"),
      signatureOn("field_3", 1, "50"),
    ];

    expect(idsOf(fields)).toEqual(["field_3", "field_2", "field_1"]);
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

const text = (inserted: boolean) =>
  createField({ id: "field_1", type: FieldType.TEXT, inserted, fieldMeta: textMeta(false) });

describe("isFinishedBySave", () => {
  it("is true when a field is filled in, and false when it is changed or emptied", () => {
    expect(isFinishedBySave({ before: text(false), after: text(true) })).toBe(true);
    expect(isFinishedBySave({ before: text(true), after: text(true) })).toBe(false);
    expect(isFinishedBySave({ before: text(true), after: text(false) })).toBe(false);
  });

  it.each([
    { name: "the only box", values: ["A"], rule: {}, from: null, to: "[0]", expected: true },
    {
      name: "one of several",
      values: ["A", "B"],
      rule: {},
      from: null,
      to: "[0]",
      expected: false,
    },
    {
      name: "the last box",
      values: ["A", "B"],
      rule: {},
      from: "[0]",
      to: "[0,1]",
      expected: true,
    },
    {
      name: "enough for “at least”, with a box left",
      values: ["A", "B", "C"],
      rule: atLeastTwo,
      from: "[0]",
      to: "[0,1]",
      expected: false,
    },
    {
      name: "as many as “exactly” asks for",
      values: ["A", "B", "C"],
      rule: { validationRule: "Select exactly", validationLength: 1 },
      from: null,
      to: "[1]",
      expected: true,
    },
    {
      name: "as many as “at most” allows",
      values: ["A", "B", "C"],
      rule: { validationRule: "Select at most", validationLength: 2 },
      from: "[0]",
      to: "[0,1]",
      expected: true,
    },
  ])("is $expected for ticking $name", ({ values, rule, from, to, expected }) => {
    expect(
      isFinishedBySave({
        before: checkbox("field_1", from, values, rule),
        after: checkbox("field_1", to, values, rule),
      }),
    ).toBe(expected);
  });
});
