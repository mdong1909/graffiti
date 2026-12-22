import { db } from "@db/client";
import { documentAuditLogs, envelopes, fields as fieldsTable, recipients } from "@db/schema/index";
import { assertFound } from "@db/seed/utils";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FieldType, SendStatus } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { TCheckboxFieldMeta, TFieldMetaSchema } from "@graffiti/shared/types/field-meta.ts";
import { SignatureLevel } from "@graffiti/shared/types/signature-level.ts";
import { and, asc, count, eq, inArray } from "drizzle-orm";

import {
  apiCreateEnvelopeItem,
  apiCreateFields,
  apiCreateTestContext,
  apiDistributeEnvelope,
  apiDistributeEnvelopeRaw,
  apiGetEnvelope,
  apiSeedDraftDocument,
  apiSeedPendingDocument,
  apiSetFieldsRaw,
  apiTeamId,
} from "../../../fixtures/api-seeds";
import { fateDeleteEnvelopeItem, fateNodes, fateSetFields } from "../../../fixtures/fate-editor";
import { fateErrorCode } from "../../../fixtures/fate-envelope";
import { postSignRoute } from "../../../fixtures/signing";
import { expect, test } from "../../../fixtures/test";
import type { APIRequestContext } from "../../../fixtures/test";

type SetFieldsInput = Record<string, unknown> & { id?: string };

// Saves fields the way the editor does and throws with the refusal when the save fails.
const setFields = async (
  api: APIRequestContext,
  envelopeId: string,
  fields: Array<SetFieldsInput>,
) => {
  const result = await fateSetFields(api, {
    teamId: apiTeamId(api),
    envelopeId,
    envelopeType: "DOCUMENT",
    fields,
  });

  if (!result.ok) {
    throw new Error(JSON.stringify(result.error));
  }

  return { fields: fateNodes<unknown>(result.data, "fields") };
};

const findField = async (fieldId: string) =>
  assertFound(
    await db.query.fields.findFirst({
      where: eq(fieldsTable.id, fieldId),
    }),
    "field",
  );

const FIELD_SIZE = { width: 20, height: 5 };

const SIGNATURE_FIELD = {
  type: FieldType.SIGNATURE,
  page: 1,
  positionX: 60,
  positionY: 5,
  ...FIELD_SIZE,
};

const option = (id: number, value: string, checked = false) => ({ id, checked, value });

const atLeastTwo = { validationRule: "Select at least", validationLength: 2 };

const checkboxMeta = (
  values: TCheckboxFieldMeta["values"],
  overrides: Partial<TCheckboxFieldMeta> = {},
): TCheckboxFieldMeta => ({
  type: "checkbox",
  direction: "vertical",
  values,
  ...overrides,
});

const expectFateErrorCode = async (
  response: Awaited<ReturnType<APIRequestContext["post"]>>,
  code: string,
) => {
  expect(response.ok()).toBeFalsy();

  const body = await response.json();

  expect(JSON.stringify(body)).toContain(code);
};

const findFieldByExternalId = <T extends { externalId?: string | null }>(
  fields: Array<T>,
  externalId: string,
): T => {
  const field = fields.find((field) => field.externalId === externalId);

  if (!field) {
    throw new Error(`Field with external ID ${externalId} not found`);
  }

  return field;
};

const FILE_GROUP_ID = "grp_files";

/**
 * Seeds a draft with one single-option checkbox per file, all in one group with the rule
 * "at least 2". The rule can only be satisfied while two or more files remain.
 */
const seedGroupAcrossFiles = async (fileCount: number) => {
  const { envelope, api } = await apiSeedDraftDocument({
    recipients: [{ email: `group-files-${Date.now()}@test.graffiti.test`, name: "Files Signer" }],
    fieldsPerRecipient: [[SIGNATURE_FIELD]],
  });

  for (let fileNumber = 2; fileNumber <= fileCount; fileNumber += 1) {
    await apiCreateEnvelopeItem(api, envelope.id, `document-${fileNumber}.pdf`);
  }

  const { envelopeItems } = await apiGetEnvelope(api, envelope.id);

  await apiCreateFields(
    api,
    envelope.id,
    envelopeItems.map((envelopeItem, index) => ({
      recipientId: envelope.recipients[0].id,
      envelopeItemId: envelopeItem.id,
      type: FieldType.CHECKBOX,
      page: 1,
      positionX: 5,
      positionY: 20,
      ...FIELD_SIZE,
      groupId: FILE_GROUP_ID,
      externalId: `checkbox-file-${index + 1}`,
      fieldMeta: {
        type: "checkbox",
        required: true,
        values: [option(1, `Option ${index + 1}`)],
        ...atLeastTwo,
      },
    })),
  );

  return { envelope, api, envelopeItems };
};

const expectRuleRemovedFromFirstFile = async (envelopeId: string) => {
  const remainingFields = await db.query.fields.findMany({
    where: and(eq(fieldsTable.envelopeId, envelopeId), eq(fieldsTable.groupId, FILE_GROUP_ID)),
  });

  expect(remainingFields.map((field) => field.externalId)).toEqual(["checkbox-file-1"]);
  expect(remainingFields[0].fieldMeta).not.toHaveProperty("validationRule");
  expect(remainingFields[0].fieldMeta).not.toHaveProperty("validationLength");
};

const singleOptionRadioField = (externalId: string, positionY: number, groupId?: string) => ({
  type: FieldType.RADIO,
  page: 1,
  positionX: 5,
  positionY,
  ...FIELD_SIZE,
  groupId,
  externalId,
  fieldMeta: { type: "radio", values: [option(1, externalId)] },
});

test.describe("[ENVELOPE_FIELD_GROUPS]", () => {
  test("create and update validation", async ({ request }) => {
    const { envelope, api } = await apiSeedDraftDocument({
      recipients: [
        { email: "group-api-one@test.graffiti.test", name: "Recipient One" },
        { email: "group-api-two@test.graffiti.test", name: "Recipient Two" },
      ],
      fieldsPerRecipient: [[SIGNATURE_FIELD], [SIGNATURE_FIELD]],
    });

    const [recipientOne, recipientTwo] = envelope.recipients;
    const envelopeItemId = envelope.envelopeItems[0].id;

    const createFields = async (fields: Array<Record<string, unknown>>) =>
      await apiSetFieldsRaw(api, envelope.id, (existing) => [
        ...existing,
        ...fields.map((field) => ({ envelopeItemId, page: 1, ...FIELD_SIZE, ...field })),
      ]);

    // Signature, date and initials fields cannot be grouped.
    for (const type of [FieldType.SIGNATURE, FieldType.DATE, FieldType.INITIALS]) {
      const response = await createFields([
        {
          recipientId: recipientOne.id,
          type,
          positionX: 5,
          positionY: 10,
          groupId: "grp_not_allowed",
        },
      ]);

      expect(response.ok, `${type} should not be groupable`).toBeFalsy();
    }

    // A blank group ID is rejected rather than stored, since it would read as grouped in
    // some checks and ungrouped in others.
    for (const groupId of ["", "   "]) {
      const response = await createFields([
        {
          recipientId: recipientOne.id,
          type: FieldType.TEXT,
          positionX: 5,
          positionY: 10,
          groupId,
        },
      ]);

      expect(response.ok, `groupId ${JSON.stringify(groupId)} should be rejected`).toBe(false);
    }

    // Groups cannot span recipients.
    const crossRecipientResponse = await createFields([
      {
        recipientId: recipientOne.id,
        type: FieldType.TEXT,
        positionX: 5,
        positionY: 10,
        groupId: "grp_cross",
      },
      {
        recipientId: recipientTwo.id,
        type: FieldType.TEXT,
        positionX: 5,
        positionY: 20,
        groupId: "grp_cross",
      },
    ]);

    expect(crossRecipientResponse.ok).toBeFalsy();

    // Groups cannot mix field types.
    const mixedTypeResponse = await createFields([
      {
        recipientId: recipientOne.id,
        type: FieldType.TEXT,
        positionX: 5,
        positionY: 10,
        groupId: "grp_mixed",
      },
      {
        recipientId: recipientOne.id,
        type: FieldType.NUMBER,
        positionX: 5,
        positionY: 20,
        groupId: "grp_mixed",
      },
    ]);

    expect(mixedTypeResponse.ok).toBeFalsy();

    // Settings which are not set match however they are sent. A field without any settings is
    // given defaults such as an empty label, which is the same as the other field having none.
    const unsetSettingsResponse = await createFields([
      {
        recipientId: recipientOne.id,
        type: FieldType.TEXT,
        positionX: 5,
        positionY: 60,
        groupId: "grp_unset",
      },
      {
        recipientId: recipientOne.id,
        type: FieldType.TEXT,
        positionX: 5,
        positionY: 70,
        groupId: "grp_unset",
        fieldMeta: { type: "text", fontSize: 10 },
      },
    ]);

    expect(unsetSettingsResponse.ok, JSON.stringify(unsetSettingsResponse)).toBeTruthy();

    // A setting which is set on one field only still has to match, and is the one named.
    const setOnOneFieldResponse = await createFields([
      {
        recipientId: recipientOne.id,
        type: FieldType.TEXT,
        positionX: 5,
        positionY: 80,
        groupId: "grp_unset",
        fieldMeta: { type: "text", required: true },
      },
    ]);

    expect(setOnOneFieldResponse.ok).toBe(false);
    // Not followed by a comma, so no other setting is named with it.
    expect(JSON.stringify(setOnOneFieldResponse)).toMatch(/fields in the group: required(?!,)/);

    // A valid checkbox group with a shared rule.
    await apiCreateFields(
      api,
      envelope.id,
      ["checkbox-a", "checkbox-b"].map((externalId, index) => ({
        recipientId: recipientOne.id,
        envelopeItemId,
        type: FieldType.CHECKBOX,
        page: 1,
        positionX: 5,
        positionY: 10 + index * 15,
        ...FIELD_SIZE,
        groupId: "grp_checkbox",
        externalId,
        fieldMeta: { type: "checkbox", values: [option(1, `${externalId}-1`)], ...atLeastTwo },
      })),
    );

    const { fields } = await apiGetEnvelope(api, envelope.id);
    const checkboxA = findFieldByExternalId(fields, "checkbox-a");
    const checkboxB = findFieldByExternalId(fields, "checkbox-b");

    const replaceField = async (fieldId: string, changes: Record<string, unknown>) =>
      await apiSetFieldsRaw(api, envelope.id, (existing) =>
        existing.map((field) => (field.id === fieldId ? { ...field, ...changes } : field)),
      );

    // Changing the type of a grouped field is rejected.
    const changeTypeResponse = await replaceField(checkboxA.id, {
      type: FieldType.TEXT,
      fieldMeta: { type: "text" },
    });

    expect(changeTypeResponse.ok).toBeFalsy();

    const ruleMeta = {
      type: "checkbox",
      required: true,
      validationRule: "Select at least",
      validationLength: 1,
    };

    // Saving a rule on one field only leaves the siblings out of step, which is rejected.
    const updateOneResponse = await replaceField(checkboxA.id, {
      type: FieldType.CHECKBOX,
      fieldMeta: { ...ruleMeta, values: [option(1, "checkbox-a-1")] },
    });

    expect(updateOneResponse.ok).toBe(false);

    // Saving it on every field of the group is accepted.
    const updateAllResponse = await apiSetFieldsRaw(api, envelope.id, (existing) =>
      existing.map((field) =>
        field.type === FieldType.CHECKBOX
          ? { ...field, fieldMeta: { ...ruleMeta, values: [option(1, `${field.externalId}-1`)] } }
          : field,
      ),
    );

    expect(updateAllResponse.ok, JSON.stringify(updateAllResponse)).toBeTruthy();

    const updatedSibling = await findField(checkboxB.id);

    expect(updatedSibling.fieldMeta).toMatchObject({ validationLength: 1, required: true });

    // Deleting a field which leaves the group unable to satisfy its rule is rejected.
    const restoreRuleResponse = await apiSetFieldsRaw(api, envelope.id, (existing) =>
      existing.map((field) =>
        field.type === FieldType.CHECKBOX
          ? {
              ...field,
              fieldMeta: {
                type: "checkbox",
                required: true,
                values: [option(1, `${field.externalId}-1`)],
                ...atLeastTwo,
              },
            }
          : field,
      ),
    );

    expect(restoreRuleResponse.ok, JSON.stringify(restoreRuleResponse)).toBeTruthy();

    const deleteResponse = await apiSetFieldsRaw(api, envelope.id, (existing) =>
      existing.filter((field) => field.id !== checkboxB.id),
    );

    expect(deleteResponse.ok).toBeFalsy();
    const [{ checkboxBCount }] = await db
      .select({ checkboxBCount: count() })
      .from(fieldsTable)
      .where(eq(fieldsTable.id, checkboxB.id));

    expect(checkboxBCount).toBe(1);
  });

  test("a field cannot be put into the group of another recipient by saving it under that recipient", async ({
    request,
  }) => {
    const { envelope, api } = await apiSeedDraftDocument({
      recipients: [
        { email: "group-owner-one@test.graffiti.test", name: "Recipient One" },
        { email: "group-owner-two@test.graffiti.test", name: "Recipient Two" },
      ],
      fieldsPerRecipient: [
        [SIGNATURE_FIELD, singleOptionRadioField("radio-one", 20)],
        [
          SIGNATURE_FIELD,
          singleOptionRadioField("radio-two-a", 35, "grp_two"),
          singleOptionRadioField("radio-two-b", 50, "grp_two"),
        ],
      ],
    });

    const recipientTwo = envelope.recipients[1];
    const radioOne = findFieldByExternalId(envelope.fields, "radio-one");

    const saveFields = async (overrides: { recipientId?: number; groupId?: string } = {}) =>
      await setFields(
        api,
        envelope.id,
        envelope.fields.map((field) => ({
          id: field.id,
          envelopeItemId: field.envelopeItemId,
          type: field.type,
          recipientId: field.recipientId,
          page: field.page,
          positionX: Number(field.positionX),
          positionY: Number(field.positionY),
          width: Number(field.width),
          height: Number(field.height),
          fieldMeta: field.fieldMeta ?? undefined,
          ...(field.id === radioOne.id ? overrides : null),
        })),
      );

    // The group would look valid for recipient two, while the stored field stays with recipient one.
    await expect(saveFields({ recipientId: recipientTwo.id, groupId: "grp_two" })).rejects.toThrow(
      /recipient or envelope item/,
    );

    const storedRadioOne = await findField(radioOne.id);

    expect(storedRadioOne.groupId).toBeNull();
    expect(storedRadioOne.recipientId).toBe(radioOne.recipientId);

    // The same payload without the move is accepted, so only the move caused the rejection.
    const { fields: savedFields } = await saveFields();

    expect(savedFields).toHaveLength(envelope.fields.length);
  });

  test("set fields validates ungrouped field meta and checks grouped checkbox rules across the group", async ({
    request,
  }) => {
    const { envelope, api } = await apiSeedDraftDocument({
      recipients: [{ email: "set-fields-meta@test.graffiti.test", name: "Set Fields Signer" }],
      fieldsPerRecipient: [[SIGNATURE_FIELD]],
    });

    const saveFields = async (
      fields: Array<{ type: FieldType; fieldMeta: TFieldMetaSchema; groupId?: string }>,
    ) =>
      await setFields(
        api,
        envelope.id,
        fields.map((field, index) => ({
          ...field,
          envelopeItemId: envelope.envelopeItems[0].id,
          recipientId: envelope.recipients[0].id,
          page: 1,
          positionX: 5,
          positionY: 10 + index * 10,
          width: FIELD_SIZE.width,
          height: FIELD_SIZE.height,
        })),
      );

    const groupedCheckbox = (value: string) => ({
      type: FieldType.CHECKBOX,
      groupId: "grp_set_fields",
      fieldMeta: checkboxMeta([option(1, value)], atLeastTwo),
    });

    await expect(
      saveFields([
        {
          type: FieldType.TEXT,
          fieldMeta: { type: "text", text: "Fixed", required: true, readOnly: true },
        },
      ]),
    ).rejects.toThrow(/cannot be both read-only and required/);

    await expect(
      saveFields([{ type: FieldType.TEXT, fieldMeta: checkboxMeta([option(1, "A1")]) }]),
    ).rejects.toThrow(/does not match the field type/);

    // Each grouped checkbox holds a single option, so "at least 2" can only be met across the group.
    await expect(saveFields([groupedCheckbox("A1")])).rejects.toThrow(/at least 2 options/);

    const { fields } = await saveFields([groupedCheckbox("A1"), groupedCheckbox("B1")]);

    expect(fields).toHaveLength(2);
  });

  test("set fields rejects a field listed twice without changing it", async ({ request }) => {
    const groupedCheckbox = (externalId: string, positionY: number) => ({
      type: FieldType.CHECKBOX,
      page: 1,
      positionX: 5,
      positionY,
      ...FIELD_SIZE,
      groupId: "grp_listed_twice",
      externalId,
      fieldMeta: checkboxMeta([option(1, externalId)], { required: true, ...atLeastTwo }),
    });

    const { envelope, api } = await apiSeedDraftDocument({
      recipients: [{ email: "listed-twice@test.graffiti.test", name: "Listed Twice Signer" }],
      fieldsPerRecipient: [
        [SIGNATURE_FIELD, groupedCheckbox("checkbox-a", 20), groupedCheckbox("checkbox-b", 35)],
      ],
    });

    const toFieldData = (field: (typeof envelope.fields)[number]) => ({
      id: field.id,
      envelopeItemId: field.envelopeItemId,
      type: field.type,
      recipientId: field.recipientId,
      page: field.page,
      positionX: Number(field.positionX),
      positionY: Number(field.positionY),
      width: Number(field.width),
      height: Number(field.height),
      fieldMeta: field.fieldMeta ?? undefined,
    });

    const checkboxA = findFieldByExternalId(envelope.fields, "checkbox-a");

    const ungroupedCheckboxA = {
      ...toFieldData(checkboxA),
      groupId: null,
      fieldMeta: checkboxMeta([option(1, "checkbox-a")]),
    };

    // The first entry keeps checkbox A in its group, which is what lets "at least 2" pass. The
    // second takes it out, and is the one which would be stored.
    await expect(
      setFields(api, envelope.id, [...envelope.fields.map(toFieldData), ungroupedCheckboxA]),
    ).rejects.toThrow(/listed more than once/);

    const storedCheckboxA = await findField(checkboxA.id);

    expect(storedCheckboxA.groupId).toBe("grp_listed_twice");
  });

  test("deleting a file removes a group rule which can no longer be satisfied", async ({
    request,
  }) => {
    const { envelope, api, envelopeItems } = await seedGroupAcrossFiles(2);

    const deleteItemResponse = await fateDeleteEnvelopeItem(api, {
      teamId: apiTeamId(api),
      envelopeId: envelope.id,
      id: envelopeItems[1].id,
    });

    expect(deleteItemResponse.ok, JSON.stringify(deleteItemResponse)).toBeTruthy();

    await expectRuleRemovedFromFirstFile(envelope.id);

    // Distribution validates every group, so it only succeeds once the group is valid again.
    await apiDistributeEnvelope(api, envelope.id);
  });

  test("distribution validates groups and auto inserts groups with pre-checked options", async ({
    request,
  }) => {
    const ctx = await apiCreateTestContext();

    const { envelope, api } = await apiSeedDraftDocument({
      context: ctx,
      recipients: [{ email: "group-distribute@test.graffiti.test", name: "Distribute Signer" }],
      fieldsPerRecipient: [
        [
          SIGNATURE_FIELD,
          {
            type: FieldType.CHECKBOX,
            page: 1,
            positionX: 5,
            positionY: 10,
            ...FIELD_SIZE,
            groupId: "grp_checkbox",
            externalId: "checkbox-a",
            fieldMeta: { type: "checkbox", values: [option(1, "A1", true)], ...atLeastTwo },
          },
          {
            type: FieldType.CHECKBOX,
            page: 1,
            positionX: 5,
            positionY: 25,
            ...FIELD_SIZE,
            groupId: "grp_checkbox",
            externalId: "checkbox-b",
            fieldMeta: { type: "checkbox", values: [option(1, "B1", true)], ...atLeastTwo },
          },
          {
            type: FieldType.CHECKBOX,
            page: 1,
            positionX: 5,
            positionY: 40,
            ...FIELD_SIZE,
            groupId: "grp_checkbox",
            externalId: "checkbox-c",
            fieldMeta: { type: "checkbox", values: [option(1, "C1")], ...atLeastTwo },
          },
          {
            type: FieldType.CHECKBOX,
            page: 1,
            positionX: 50,
            positionY: 10,
            ...FIELD_SIZE,
            externalId: "checkbox-ungrouped",
            fieldMeta: {
              type: "checkbox",
              values: [option(1, "U1", true), option(2, "U2")],
              ...atLeastTwo,
            },
          },
          {
            type: FieldType.RADIO,
            page: 1,
            positionX: 50,
            positionY: 25,
            ...FIELD_SIZE,
            externalId: "radio-ungrouped",
            fieldMeta: { type: "radio", values: [option(1, "R1"), option(2, "R2", true)] },
          },
        ],
      ],
    });

    const { fields } = envelope;
    const checkboxC = findFieldByExternalId(fields, "checkbox-c");
    const ungroupedCheckbox = findFieldByExternalId(fields, "checkbox-ungrouped");
    const ungroupedRadio = findFieldByExternalId(fields, "radio-ungrouped");

    // Put the group in a state the editor would never produce, so distribution has to catch it.
    await db
      .update(fieldsTable)
      .set({
        fieldMeta: checkboxMeta([option(1, "C1")], {
          validationRule: "Select at least",
          validationLength: 5,
        }),
      })
      .where(eq(fieldsTable.id, checkboxC.id));

    const invalidResponse = await apiDistributeEnvelopeRaw(api, envelope.id);

    expect(invalidResponse.ok).toBeFalsy();

    await db
      .update(fieldsTable)
      .set({
        fieldMeta: checkboxMeta([option(1, "C1")], atLeastTwo),
      })
      .where(eq(fieldsTable.id, checkboxC.id));

    const validResponse = await apiDistributeEnvelopeRaw(api, envelope.id);

    expect(validResponse.ok, JSON.stringify(validResponse)).toBeTruthy();

    // Two pre-checked options across the group satisfy "at least 2", so every field is inserted.
    const insertedFields = await db.query.fields.findMany({
      where: and(eq(fieldsTable.envelopeId, envelope.id), eq(fieldsTable.groupId, "grp_checkbox")),
      orderBy: asc(fieldsTable.positionY),
    });

    expect(insertedFields.every((field) => field.inserted)).toBe(true);
    expect(insertedFields.map((field) => field.customText)).toEqual(["[0]", "[0]", ""]);

    // Ungrouped fields are judged on their own. One pre-checked option does not meet the
    // checkbox's rule, while the pre-checked radio is inserted.
    const insertedUngroupedCheckbox = await findField(ungroupedCheckbox.id);
    const insertedUngroupedRadio = await findField(ungroupedRadio.id);

    expect(insertedUngroupedCheckbox.inserted).toBe(false);
    expect(insertedUngroupedRadio).toMatchObject({ inserted: true, customText: "1" });

    // Field settings are still checked when the document is sent again to a recipient who
    // already has it, and an unknown checkbox rule is rejected with nothing pre-checked.
    await db
      .update(recipients)
      .set({
        sendStatus: SendStatus.SENT,
      })
      .where(eq(recipients.envelopeId, envelope.id));

    await db
      .update(fieldsTable)
      .set({
        fieldMeta: checkboxMeta([option(1, "U1"), option(2, "U2")], {
          validationRule: "Select between",
          validationLength: 2,
        }),
      })
      .where(eq(fieldsTable.id, ungroupedCheckbox.id));

    const resendResponse = await apiDistributeEnvelopeRaw(api, envelope.id);

    expect(fateErrorCode(resendResponse), JSON.stringify(resendResponse)).not.toBeNull();
  });

  test("signing and completion treat a group as a single field", async ({ request }) => {
    const { envelope, distributeResult } = await apiSeedPendingDocument({
      recipients: [{ email: "group-sign@test.graffiti.test", name: "Group Signer" }],
      fieldsPerRecipient: [
        [
          SIGNATURE_FIELD,
          {
            type: FieldType.TEXT,
            page: 1,
            positionX: 5,
            positionY: 10,
            ...FIELD_SIZE,
            groupId: "grp_text",
            externalId: "text-a",
            fieldMeta: { type: "text", required: true },
          },
          {
            type: FieldType.TEXT,
            page: 1,
            positionX: 5,
            positionY: 20,
            ...FIELD_SIZE,
            groupId: "grp_text",
            externalId: "text-b",
            fieldMeta: { type: "text", required: true },
          },
          {
            type: FieldType.CHECKBOX,
            page: 1,
            positionX: 5,
            positionY: 35,
            ...FIELD_SIZE,
            groupId: "grp_checkbox",
            externalId: "checkbox-a",
            fieldMeta: {
              type: "checkbox",
              required: true,
              values: [option(1, "A1")],
              ...atLeastTwo,
            },
          },
          {
            type: FieldType.CHECKBOX,
            page: 1,
            positionX: 5,
            positionY: 50,
            ...FIELD_SIZE,
            groupId: "grp_checkbox",
            externalId: "checkbox-b",
            fieldMeta: {
              type: "checkbox",
              required: true,
              values: [option(1, "B1")],
              ...atLeastTwo,
            },
          },
        ],
      ],
    });

    const { fields } = envelope;
    const { token: recipientToken } = distributeResult.recipients[0];

    const signatureField = fields.find((field) => field.type === FieldType.SIGNATURE);
    const textA = findFieldByExternalId(fields, "text-a");
    const textB = findFieldByExternalId(fields, "text-b");
    const checkboxA = findFieldByExternalId(fields, "checkbox-a");
    const checkboxB = findFieldByExternalId(fields, "checkbox-b");

    if (!signatureField) {
      throw new Error("Signature field not found");
    }

    // Signing one field of a shared value group returns every field in the group.
    const textSignResponse = await postSignRoute(request, recipientToken, "field", {
      fieldId: textA.id,
      fieldValue: { type: FieldType.TEXT, value: "Acme Inc" },
    });

    expect(textSignResponse.ok(), await textSignResponse.text()).toBeTruthy();

    const { signedFields } = (await textSignResponse.json()) as {
      signedFields: Array<{ id: string; customText: string }>;
    };

    expect(signedFields.map((field) => field.id).sort()).toEqual([textA.id, textB.id].sort());
    expect(signedFields.every((field) => field.customText === "Acme Inc")).toBe(true);

    await postSignRoute(request, recipientToken, "field", {
      fieldId: signatureField.id,
      fieldValue: { type: FieldType.SIGNATURE, value: "Signature" },
    });

    // The checkbox group has not been answered yet.
    const unsignedCompleteResponse = await postSignRoute(request, recipientToken, "complete", {
      envelopeId: envelope.id,
    });

    await expectFateErrorCode(unsignedCompleteResponse, AppErrorCode.RECIPIENT_HAS_UNSIGNED_FIELDS);

    // A single tick is accepted but the group's rule is not satisfied.
    const singleTickResponse = await postSignRoute(request, recipientToken, "field", {
      fieldId: checkboxA.id,
      fieldValue: { type: FieldType.CHECKBOX, value: [0] },
    });

    expect(singleTickResponse.ok(), await singleTickResponse.text()).toBeTruthy();

    const invalidCompleteResponse = await postSignRoute(request, recipientToken, "complete", {
      envelopeId: envelope.id,
    });

    await expectFateErrorCode(invalidCompleteResponse, AppErrorCode.RECIPIENT_HAS_UNSIGNED_FIELDS);

    // Ticking the sibling satisfies the rule and completion succeeds.
    const secondTickResponse = await postSignRoute(request, recipientToken, "field", {
      fieldId: checkboxB.id,
      fieldValue: { type: FieldType.CHECKBOX, value: [0] },
    });

    expect(secondTickResponse.ok(), await secondTickResponse.text()).toBeTruthy();

    const getLoggedFieldIds = async (type: string) => {
      const auditLogs = await db.query.documentAuditLogs.findMany({
        where: and(eq(documentAuditLogs.envelopeId, envelope.id), eq(documentAuditLogs.type, type)),
      });

      return auditLogs.map((auditLog) => (auditLog.data as { fieldId: string }).fieldId).sort();
    };

    // Each tick writes both checkbox fields, but only the ticked one changed, so each field
    // is logged once. Both text fields are logged, since both took the value.
    expect(await getLoggedFieldIds(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED)).toEqual(
      [textA, textB, signatureField, checkboxA, checkboxB].map((field) => field.id).sort(),
    );

    // Unticking A clears it while B keeps the group answered. A is logged as cleared.
    const untickResponse = await postSignRoute(request, recipientToken, "field", {
      fieldId: checkboxA.id,
      fieldValue: { type: FieldType.CHECKBOX, value: [] },
    });

    expect(untickResponse.ok(), await untickResponse.text()).toBeTruthy();
    expect(await getLoggedFieldIds(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_UNINSERTED)).toEqual([
      checkboxA.id,
    ]);

    const retickResponse = await postSignRoute(request, recipientToken, "field", {
      fieldId: checkboxA.id,
      fieldValue: { type: FieldType.CHECKBOX, value: [0] },
    });

    expect(retickResponse.ok(), await retickResponse.text()).toBeTruthy();

    const completeResponse = await postSignRoute(request, recipientToken, "complete", {
      envelopeId: envelope.id,
    });

    expect(completeResponse.ok(), await completeResponse.text()).toBeTruthy();
  });

  test("signing an optional field with an empty value is logged as an insertion", async ({
    request,
  }) => {
    const { envelope, distributeResult } = await apiSeedPendingDocument({
      recipients: [{ email: "empty-value-sign@test.graffiti.test", name: "Empty Value Signer" }],
      fieldsPerRecipient: [
        [
          SIGNATURE_FIELD,
          {
            type: FieldType.TEXT,
            page: 1,
            positionX: 5,
            positionY: 10,
            ...FIELD_SIZE,
            externalId: "optional-text",
            fieldMeta: { type: "text", required: false },
          },
        ],
      ],
    });

    const { token: recipientToken } = distributeResult.recipients[0];
    const textField = findFieldByExternalId(envelope.fields, "optional-text");

    for (const value of ["Acme Inc", ""]) {
      const response = await postSignRoute(request, recipientToken, "field", {
        fieldId: textField.id,
        fieldValue: { type: FieldType.TEXT, value },
      });

      expect(response.ok(), await response.text()).toBeTruthy();
    }

    const storedField = await findField(textField.id);

    expect(storedField.inserted).toBe(true);
    expect(storedField.customText).toBe("");

    const auditLogs = await db.query.documentAuditLogs.findMany({
      where: and(
        eq(documentAuditLogs.envelopeId, envelope.id),
        inArray(documentAuditLogs.type, [
          DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED,
          DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_UNINSERTED,
        ]),
      ),
      orderBy: asc(documentAuditLogs.createdAt),
    });

    expect(auditLogs.map((auditLog) => auditLog.type)).toEqual([
      DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED,
      DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED,
    ]);
  });

  test("a qualified signature envelope cannot be completed with a broken checkbox rule", async ({
    request,
  }) => {
    const { envelope, distributeResult } = await apiSeedPendingDocument({
      recipients: [{ email: "group-tsp@test.graffiti.test", name: "Group TSP Signer" }],
      fieldsPerRecipient: [
        [
          SIGNATURE_FIELD,
          {
            type: FieldType.CHECKBOX,
            page: 1,
            positionX: 5,
            positionY: 35,
            ...FIELD_SIZE,
            externalId: "checkbox",
            fieldMeta: {
              type: "checkbox",
              required: true,
              values: [option(1, "A"), option(2, "B"), option(3, "C")],
              ...atLeastTwo,
            },
          },
        ],
      ],
    });

    // These envelopes are completed through the signing provider flow instead of the
    // usual completion, so they need their own check.
    await db
      .update(envelopes)
      .set({
        signatureLevel: SignatureLevel.QES,
      })
      .where(eq(envelopes.id, envelope.id));

    const { token: recipientToken } = distributeResult.recipients[0];

    const signatureField = envelope.fields.find((field) => field.type === FieldType.SIGNATURE);
    const checkbox = findFieldByExternalId(envelope.fields, "checkbox");

    if (!signatureField) {
      throw new Error("Signature field not found");
    }

    for (const [fieldId, fieldValue] of [
      [signatureField.id, { type: FieldType.SIGNATURE, value: "Signature" }],
      [checkbox.id, { type: FieldType.CHECKBOX, value: [0] }],
    ] as const) {
      const signResponse = await postSignRoute(request, recipientToken, "field", {
        fieldId,
        fieldValue,
      });

      expect(signResponse.ok(), await signResponse.text()).toBeTruthy();
    }

    const completeResponse = await postSignRoute(request, recipientToken, "complete", {
      envelopeId: envelope.id,
    });

    await expectFateErrorCode(completeResponse, AppErrorCode.RECIPIENT_HAS_UNSIGNED_FIELDS);
  });
});
