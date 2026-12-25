import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import { SignatureLevel } from "@graffiti/shared/types/signature-level.ts";
import { and, asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { documentAuditLogs, envelopes, fields } from "../../../../db/schema/index";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import {
  assertAccepted,
  completeSigning,
  fieldLabelled,
  findFields,
  seedEditorDocument,
  sendDocument,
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

const SIGNATURE = {
  type: FieldType.SIGNATURE,
  positionY: 5,
  fieldMeta: { type: "signature", label: "signature" },
};

/** Three options, of which at least two have to be ticked. */
const CHECKBOX = {
  type: FieldType.CHECKBOX,
  positionY: 35,
  fieldMeta: {
    type: "checkbox",
    label: "checkbox",
    required: true,
    values: ["A", "B", "C"].map((value, index) => ({ id: index + 1, value })),
    validationRule: "Select at least",
    validationLength: 2,
  },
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

  assertAccepted(await sendDocument(document));

  const stored = await findFields(document.envelopeId);

  return {
    envelopeId: document.envelopeId,
    token: document.signers[0].token,
    idOf: (name: string) => fieldLabelled(stored, name).id,
  };
};

const UNSIGNED_FIELDS = { code: AppErrorCode.RECIPIENT_HAS_UNSIGNED_FIELDS };

describe("signing a checkbox", () => {
  it("completes only once its rule is met, and logs every change", async () => {
    const { envelopeId, token, idOf } = await seedSentDocument([[SIGNATURE, CHECKBOX]]);

    const tick = async (value: Array<number>) =>
      await signField(token, idOf("checkbox"), { type: FieldType.CHECKBOX, value });

    await signField(token, idOf("signature"), { type: FieldType.SIGNATURE, value: "Signature" });
    await expect(completeSigning(token, envelopeId)).rejects.toMatchObject(UNSIGNED_FIELDS);

    await tick([0]);
    await expect(completeSigning(token, envelopeId)).rejects.toMatchObject(UNSIGNED_FIELDS);

    await tick([]);
    await tick([0, 2]);

    expect(await findLoggedFieldIds(envelopeId, "DOCUMENT_FIELD_INSERTED")).toEqual(
      ["signature", "checkbox", "checkbox"].map(idOf),
    );
    expect(await findLoggedFieldIds(envelopeId, "DOCUMENT_FIELD_UNINSERTED")).toEqual([
      idOf("checkbox"),
    ]);
    expect(await completeSigning(token, envelopeId)).toMatchObject({ status: "SIGNED" });
  });

  // These complete through the signing provider instead, so they need their own check.
  it("doesn't complete a qualified signature with a broken checkbox rule", async () => {
    const { envelopeId, token, idOf } = await seedSentDocument([[SIGNATURE, CHECKBOX]]);

    await db
      .update(envelopes)
      .set({
        signatureLevel: SignatureLevel.QES,
      })
      .where(eq(envelopes.id, envelopeId));
    await signField(token, idOf("signature"), { type: FieldType.SIGNATURE, value: "Signature" });
    await signField(token, idOf("checkbox"), { type: FieldType.CHECKBOX, value: [0] });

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
          fieldMeta: { type: "text", label: "optional", required: false },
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

describe("signing a text field", () => {
  it("logs what was typed each time, and empties the field once it's removed", async () => {
    const { envelopeId, token, idOf } = await seedSentDocument([
      [
        SIGNATURE,
        {
          type: FieldType.TEXT,
          positionY: 10,
          fieldMeta: { type: "text", label: "text" },
        },
      ],
    ]);

    for (const value of ["First value", "Second value", null, "Third value", null]) {
      await signField(token, idOf("text"), { type: FieldType.TEXT, value });
    }

    expect(fieldLabelled(await findFields(envelopeId), "text")).toMatchObject({
      inserted: false,
      customText: "",
    });

    const logs = await db.query.documentAuditLogs.findMany({
      where: and(
        eq(documentAuditLogs.envelopeId, envelopeId),
        eq(documentAuditLogs.type, "DOCUMENT_FIELD_INSERTED"),
      ),
      orderBy: asc(documentAuditLogs.createdAt),
    });

    expect(logs).toMatchObject(
      ["First value", "Second value", "Third value"].map((data) => ({
        data: {
          field: {
            type: FieldType.TEXT,
            data,
          },
        },
      })),
    );
  });
});
