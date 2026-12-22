import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FieldType, SendStatus } from "@graffiti/shared/records/enums.ts";
import type { TFieldMetaSchema } from "@graffiti/shared/types/field-meta.ts";
import { SignatureLevel } from "@graffiti/shared/types/signature-level.ts";
import { and, asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { documentAuditLogs, envelopes, fields, recipients } from "../../../../db/schema/index";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import {
  assertAccepted,
  completeSigning,
  fieldNamed,
  findFields,
  seedEditorDocument,
  sendEditorDocument,
  signField,
} from "../testing/editor-document.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const SIGNATURE = { type: FieldType.SIGNATURE, positionY: 5, externalId: "signature" };

const checkboxMeta = (
  options: Array<{ value: string; checked?: boolean }>,
  rule = { validationRule: "Select at least", validationLength: 2 },
): TFieldMetaSchema => ({
  type: "checkbox",
  direction: "vertical",
  required: true,
  values: options.map(({ value, checked = false }, index) => ({ id: index + 1, checked, value })),
  ...rule,
});

const checkbox = (
  name: string,
  positionY: number,
  options: Parameters<typeof checkboxMeta>[0],
  groupId?: string,
) => ({
  type: FieldType.CHECKBOX,
  positionY,
  groupId,
  externalId: name,
  fieldMeta: checkboxMeta(options),
});

const setFieldMeta = async (id: string, fieldMeta: TFieldMetaSchema) => {
  await db
    .update(fields)
    .set({
      fieldMeta,
    })
    .where(eq(fields.id, id));
};

const findLoggedFieldIds = async (envelopeId: string, type: string) => {
  const logs = await db.query.documentAuditLogs.findMany({
    where: and(eq(documentAuditLogs.envelopeId, envelopeId), eq(documentAuditLogs.type, type)),
    orderBy: asc(documentAuditLogs.createdAt),
  });

  return logs.map(({ data }) =>
    typeof data === "object" && data !== null && "fieldId" in data ? data.fieldId : null,
  );
};

/** A sent document with one signer, and its fields by name. */
const seedSentDocument = async (drafts: Parameters<typeof seedEditorDocument>[0]) => {
  const document = await seedEditorDocument(drafts);

  assertAccepted(await sendEditorDocument(document));

  const stored = await findFields(document.envelopeId);

  return {
    envelopeId: document.envelopeId,
    token: document.signers[0].token,
    idOf: (name: string) => fieldNamed(stored, name).id,
  };
};

const UNSIGNED_FIELDS = { code: AppErrorCode.RECIPIENT_HAS_UNSIGNED_FIELDS };

describe("envelope.distribute", () => {
  it("checks every group, and fills in the groups whose pre-checked options meet the rule", async () => {
    const document = await seedEditorDocument([
      [
        SIGNATURE,
        checkbox("a", 10, [{ value: "A", checked: true }], "grp"),
        checkbox("b", 25, [{ value: "B", checked: true }], "grp"),
        checkbox("c", 40, [{ value: "C" }], "grp"),
        checkbox("ungrouped", 55, [{ value: "U1", checked: true }, { value: "U2" }]),
        {
          type: FieldType.RADIO,
          positionY: 70,
          externalId: "radio",
          fieldMeta: {
            type: "radio",
            values: [
              { id: 1, checked: false, value: "R1" },
              { id: 2, checked: true, value: "R2" },
            ],
          },
        },
      ],
    ]);
    const { envelopeId } = document;
    const draft = await findFields(envelopeId);
    const checkboxC = fieldNamed(draft, "c");

    // A state the editor would never save, so sending has to catch it.
    await setFieldMeta(
      checkboxC.id,
      checkboxMeta([{ value: "C" }], { validationRule: "Select at least", validationLength: 5 }),
    );

    expect((await sendEditorDocument(document)).ok).toBe(false);

    await setFieldMeta(checkboxC.id, checkboxMeta([{ value: "C" }]));

    expect(await sendEditorDocument(document)).toMatchObject({ ok: true });

    const sent = await findFields(envelopeId);

    expect(
      ["a", "b", "c", "ungrouped", "radio"].map((name) => {
        const { inserted, customText } = fieldNamed(sent, name);

        return { name, inserted, customText };
      }),
    ).toEqual([
      { name: "a", inserted: true, customText: "[0]" },
      { name: "b", inserted: true, customText: "[0]" },
      { name: "c", inserted: true, customText: "" },
      { name: "ungrouped", inserted: false, customText: "" },
      { name: "radio", inserted: true, customText: "1" },
    ]);
  });

  it("checks the settings again when the document is sent again", async () => {
    const document = await seedEditorDocument([
      [SIGNATURE, checkbox("a", 10, [{ value: "A" }, { value: "B" }])],
    ]);

    assertAccepted(await sendEditorDocument(document));
    await db
      .update(recipients)
      .set({
        sendStatus: SendStatus.SENT,
      })
      .where(eq(recipients.envelopeId, document.envelopeId));

    expect(await sendEditorDocument(document)).toMatchObject({ ok: true });

    await setFieldMeta(
      fieldNamed(await findFields(document.envelopeId), "a").id,
      checkboxMeta([{ value: "A" }, { value: "B" }], {
        validationRule: "Select between",
        validationLength: 2,
      }),
    );

    expect((await sendEditorDocument(document)).ok).toBe(false);
  });
});

describe("signing a field group", () => {
  const TEXT = {
    type: FieldType.TEXT,
    groupId: "grp_text",
    fieldMeta: { type: "text", required: true },
  };

  it("gives a value to every field of the group", async () => {
    const { envelopeId, token, idOf } = await seedSentDocument([
      [
        SIGNATURE,
        { ...TEXT, positionY: 10, externalId: "text-a" },
        { ...TEXT, positionY: 20, externalId: "text-b" },
      ],
    ]);

    const { signedFields } = await signField(token, idOf("text-a"), {
      type: FieldType.TEXT,
      value: "Acme Inc",
    });

    const both = new Set([idOf("text-a"), idOf("text-b")]);

    expect(new Set(signedFields.map(({ id }) => id))).toEqual(both);
    expect(signedFields.map(({ customText }) => customText)).toEqual(["Acme Inc", "Acme Inc"]);
    expect(new Set(await findLoggedFieldIds(envelopeId, "DOCUMENT_FIELD_INSERTED"))).toEqual(both);
  });

  it("completes only once the group's checkbox rule is met, and logs only the ticked field", async () => {
    const { envelopeId, token, idOf } = await seedSentDocument([
      [
        SIGNATURE,
        checkbox("a", 35, [{ value: "A" }], "grp"),
        checkbox("b", 50, [{ value: "B" }], "grp"),
      ],
    ]);

    const tick = async (name: string, value: Array<number>) =>
      await signField(token, idOf(name), { type: FieldType.CHECKBOX, value });

    await signField(token, idOf("signature"), { type: FieldType.SIGNATURE, value: "Signature" });
    await expect(completeSigning(token, envelopeId)).rejects.toMatchObject(UNSIGNED_FIELDS);

    await tick("a", [0]);
    await expect(completeSigning(token, envelopeId)).rejects.toMatchObject(UNSIGNED_FIELDS);

    await tick("b", [0]);

    // Each tick writes both fields, but changes only one.
    expect(await findLoggedFieldIds(envelopeId, "DOCUMENT_FIELD_INSERTED")).toEqual(
      ["signature", "a", "b"].map(idOf),
    );

    await tick("a", []);

    expect(await findLoggedFieldIds(envelopeId, "DOCUMENT_FIELD_UNINSERTED")).toEqual([idOf("a")]);

    await tick("a", [0]);

    expect(await completeSigning(token, envelopeId)).toMatchObject({ status: "SIGNED" });
  });

  // These complete through the signing provider instead, so they need their own check.
  it("doesn't complete a qualified signature with a broken checkbox rule", async () => {
    const { envelopeId, token, idOf } = await seedSentDocument([
      [SIGNATURE, checkbox("a", 35, [{ value: "A" }, { value: "B" }, { value: "C" }])],
    ]);

    await db
      .update(envelopes)
      .set({
        signatureLevel: SignatureLevel.QES,
      })
      .where(eq(envelopes.id, envelopeId));
    await signField(token, idOf("signature"), { type: FieldType.SIGNATURE, value: "Signature" });
    await signField(token, idOf("a"), { type: FieldType.CHECKBOX, value: [0] });

    await expect(completeSigning(token, envelopeId)).rejects.toMatchObject(UNSIGNED_FIELDS);
  });
});

describe("signing an optional field", () => {
  it("logs an empty value as an insertion", async () => {
    const { envelopeId, token, idOf } = await seedSentDocument([
      [
        SIGNATURE,
        {
          type: FieldType.TEXT,
          positionY: 10,
          externalId: "optional",
          fieldMeta: { type: "text", required: false },
        },
      ],
    ]);

    for (const value of ["Acme Inc", ""]) {
      await signField(token, idOf("optional"), { type: FieldType.TEXT, value });
    }

    expect(
      assertFound(
        await db.query.fields.findFirst({
          where: eq(fields.id, idOf("optional")),
        }),
        "field",
      ),
    ).toMatchObject({ inserted: true, customText: "" });
    expect(await findLoggedFieldIds(envelopeId, "DOCUMENT_FIELD_INSERTED")).toEqual([
      idOf("optional"),
      idOf("optional"),
    ]);
    expect(await findLoggedFieldIds(envelopeId, "DOCUMENT_FIELD_UNINSERTED")).toEqual([]);
  });
});
