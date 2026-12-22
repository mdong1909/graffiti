import { describe, expect, it } from "vite-plus/test";

import { FieldType } from "../records/enums.ts";
import type { Field } from "../records/rows.ts";
import type { TCheckboxFieldMeta, TTextFieldMeta } from "../types/field-meta.ts";
import {
  getPendingSigningItems,
  getSigningItemPendingFields,
  getSigningItems,
  hasIncompleteFields,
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
  groupId: null,
  externalId: null,
  ...overrides,
});

const textMeta = (required: boolean): TTextFieldMeta => ({ type: "text", required });

const checkboxMeta = (
  values: Array<string>,
  overrides: Partial<TCheckboxFieldMeta> = {},
): TCheckboxFieldMeta => ({
  type: "checkbox",
  direction: "vertical",
  values: values.map((value, index) => ({ id: index + 1, checked: false, value })),
  ...overrides,
});

const atLeastTwo = { validationRule: "Select at least", validationLength: 2 };

describe("getSigningItems", () => {
  it("treats a group as a single item with the first field by document order as primary", () => {
    const fields = [
      createField({
        id: "field_3",
        type: FieldType.TEXT,
        groupId: "g",
        page: 2,
        fieldMeta: textMeta(true),
      }),
      createField({
        id: "field_2",
        type: FieldType.TEXT,
        groupId: "g",
        page: 1,
        fieldMeta: textMeta(true),
      }),
      createField({ id: "field_1", type: FieldType.TEXT, fieldMeta: textMeta(false) }),
    ];

    const items = getSigningItems(fields);

    expect(items).toHaveLength(2);

    const groupItem = items.find((item) => item.groupId === "g");

    expect(groupItem?.fields.map((field) => field.id)).toEqual(["field_2", "field_3"]);
    expect(groupItem?.primaryField.id).toBe("field_2");
    expect(groupItem?.isRequired).toBe(true);
    expect(groupItem?.isInserted).toBe(false);
  });

  it("orders items and the fields of a group by file, then page, then position", () => {
    const fields = [
      createField({
        id: "field_1",
        type: FieldType.TEXT,
        groupId: "g",
        envelopeItemId: "item_2",
        page: 1,
      }),
      createField({
        id: "field_2",
        type: FieldType.TEXT,
        groupId: "g",
        envelopeItemId: "item_1",
        page: 3,
        positionX: "5",
      }),
      createField({
        id: "field_3",
        type: FieldType.TEXT,
        groupId: "g",
        envelopeItemId: "item_1",
        page: 3,
        positionY: "2",
      }),
      createField({ id: "field_4", type: FieldType.TEXT, envelopeItemId: "item_2", page: 1 }),
      createField({ id: "field_5", type: FieldType.TEXT, envelopeItemId: "item_1", page: 1 }),
    ];

    const envelopeItems = [
      { id: "item_2", order: 2 },
      { id: "item_1", order: 1 },
    ];

    const items = getSigningItems(fields, envelopeItems);

    expect(items.map((item) => item.primaryField.id)).toEqual(["field_5", "field_3", "field_4"]);
    expect(items[1].fields.map((field) => field.id)).toEqual(["field_3", "field_2", "field_1"]);
  });

  it("treats a group as inserted when any field is inserted", () => {
    const fields = [
      createField({
        id: "field_1",
        type: FieldType.TEXT,
        groupId: "g",
        inserted: true,
        customText: "A",
      }),
      createField({ id: "field_2", type: FieldType.TEXT, groupId: "g" }),
    ];

    expect(getSigningItems(fields)[0].isInserted).toBe(true);
  });
});

describe("getPendingSigningItems", () => {
  it("includes required items which are not inserted", () => {
    const fields = [
      createField({ id: "field_1", type: FieldType.TEXT, fieldMeta: textMeta(true) }),
      createField({ id: "field_2", type: FieldType.TEXT, fieldMeta: textMeta(false) }),
    ];

    expect(getPendingSigningItems(fields).map((item) => item.primaryField.id)).toEqual(["field_1"]);
  });

  it("counts an unanswered required group once", () => {
    const fields = [
      createField({ id: "field_1", type: FieldType.TEXT, groupId: "g", fieldMeta: textMeta(true) }),
      createField({ id: "field_2", type: FieldType.TEXT, groupId: "g", fieldMeta: textMeta(true) }),
      createField({ id: "field_3", type: FieldType.TEXT, groupId: "g", fieldMeta: textMeta(true) }),
    ];

    expect(getPendingSigningItems(fields)).toHaveLength(1);
  });

  it("includes an inserted checkbox which fails its validation rule", () => {
    const field = createField({
      id: "field_1",
      type: FieldType.CHECKBOX,
      inserted: true,
      customText: "[0]",
      fieldMeta: checkboxMeta(["A", "B", "C"], atLeastTwo),
    });

    const [item] = getPendingSigningItems([field]);

    expect(item.validationError).toEqual({
      type: "CHECKBOX_LENGTH",
      validationRule: ">=",
      validationLength: 2,
      selectedCount: 1,
    });
  });

  it("applies the validation rule to an inserted optional checkbox", () => {
    const field = createField({
      id: "field_1",
      type: FieldType.CHECKBOX,
      inserted: true,
      customText: "[0]",
      fieldMeta: checkboxMeta(["A", "B"], { ...atLeastTwo, required: false }),
    });

    expect(getPendingSigningItems([field])).toHaveLength(1);
  });

  it("does not flag an optional checkbox which has not been inserted", () => {
    const field = createField({
      id: "field_1",
      type: FieldType.CHECKBOX,
      fieldMeta: checkboxMeta(["A", "B"], { ...atLeastTwo, required: false }),
    });

    expect(getPendingSigningItems([field])).toHaveLength(0);
  });

  it("counts checkbox selections across a group when evaluating the rule", () => {
    const fields = [
      createField({
        id: "field_1",
        type: FieldType.CHECKBOX,
        groupId: "g",
        inserted: true,
        customText: "[0]",
        fieldMeta: checkboxMeta(["A"], atLeastTwo),
      }),
      createField({
        id: "field_2",
        type: FieldType.CHECKBOX,
        groupId: "g",
        inserted: true,
        customText: "[0]",
        fieldMeta: checkboxMeta(["B"], atLeastTwo),
      }),
    ];

    expect(getPendingSigningItems(fields)).toHaveLength(0);

    // Unticking one field drops the group's selections below the rule.
    fields[1].customText = "";

    const [item] = getPendingSigningItems(fields);

    expect(item.validationError?.selectedCount).toBe(1);
  });

  it("counts an option selected twice as one selection", () => {
    const field = createField({
      id: "field_1",
      type: FieldType.CHECKBOX,
      inserted: true,
      customText: "[0,0]",
      fieldMeta: checkboxMeta(["A", "B"], atLeastTwo),
    });

    const [item] = getPendingSigningItems([field]);

    expect(item.validationError?.selectedCount).toBe(1);
  });

  it("passes a checkbox which satisfies its rule", () => {
    const field = createField({
      id: "field_1",
      type: FieldType.CHECKBOX,
      inserted: true,
      customText: "[0,1]",
      fieldMeta: checkboxMeta(["A", "B"], atLeastTwo),
    });

    expect(getPendingSigningItems([field])).toHaveLength(0);
  });
});

const brokenRuleCheckbox = (customText: string) =>
  createField({
    id: "field_1",
    type: FieldType.CHECKBOX,
    inserted: true,
    customText,
    fieldMeta: checkboxMeta(["A", "B", "C"], {
      validationRule: "Select at least",
      validationLength: 3,
    }),
  });

describe("hasIncompleteFields", () => {
  it("treats an inserted checkbox that breaks its rule as incomplete", () => {
    expect(hasIncompleteFields([brokenRuleCheckbox("[0]")])).toBe(true);
  });
});

const pendingFieldIds = (fields: Array<Field>) => {
  const [item] = getSigningItems(fields);

  return getSigningItemPendingFields(item).map((field) => field.id);
};

const groupItem = (
  id: number,
  customText: string,
  inserted: boolean,
  rule: Partial<TCheckboxFieldMeta>,
) =>
  createField({
    id: `field_${id}`,
    type: FieldType.CHECKBOX,
    groupId: "g",
    inserted,
    customText,
    fieldMeta: checkboxMeta(["A"], { required: false, ...rule }),
  });

describe("getSigningItemPendingFields", () => {
  it("counts every field of a required group which has not been filled in", () => {
    const fields = [1, 2, 3].map((id) => groupItem(id, "", false, { required: true }));

    expect(pendingFieldIds(fields)).toEqual(["field_1", "field_2", "field_3"]);
  });

  it("only counts the fields without a selection once a group is ticked but breaks its rule", () => {
    const atLeastThree = { validationRule: "Select at least", validationLength: 3 };
    const fields = [
      groupItem(1, "[0]", true, atLeastThree),
      ...[2, 3, 4, 5].map((id) => groupItem(id, "", true, atLeastThree)),
    ];

    expect(pendingFieldIds(fields)).toEqual(["field_2", "field_3", "field_4", "field_5"]);
  });

  it("counts a single field when every field is ticked but the rule is still broken", () => {
    const atMostOne = { validationRule: "Select at most", validationLength: 1 };
    const fields = [1, 2].map((id) => groupItem(id, "[0]", true, atMostOne));

    expect(pendingFieldIds(fields)).toEqual(["field_1"]);
  });
});
