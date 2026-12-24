import { readFile } from "node:fs/promises";
import path from "node:path";

import { DocumentStatus, FieldType } from "@graffiti/shared/records/enums.ts";
import { ZFieldAndMetaSchema } from "@graffiti/shared/types/field-meta.ts";
import { asc, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "./client";
import { envelopes, fields } from "./schema/index";
import { seedPendingDocumentWithFullFields } from "./seed/documents";
import { seedTestEmail, seedUser } from "./seed/users";
import { createTestDb } from "./testing/test-db";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

type OldField = {
  type: string;
  customText?: string;
  inserted?: boolean;
  groupId?: string;
  fieldMeta: object | null;
};

const options = (...checked: Array<boolean>) =>
  checked.map((isChecked, index) => ({
    id: index + 1,
    checked: isChecked,
    value: `Option ${index + 1}`,
  }));

const keptOptions = [
  { id: 1, value: "Option 1" },
  { id: 2, value: "Option 2" },
];

const OLD_FIELDS: Array<OldField> = [
  {
    type: "NUMBER",
    customText: "12.50",
    inserted: true,
    groupId: "amounts",
    fieldMeta: {
      type: "number",
      label: "Amount",
      required: true,
      minValue: 1,
      numberFormat: null,
      textAlign: "right",
    },
  },
  {
    type: "DROPDOWN",
    customText: "Blue",
    inserted: true,
    fieldMeta: { type: "dropdown", values: [{ value: "Blue" }], fontSize: 14 },
  },
  {
    type: "RADIO",
    customText: "1",
    inserted: true,
    fieldMeta: {
      type: "radio",
      required: true,
      direction: "horizontal",
      values: options(true, false),
    },
  },
  {
    type: "RADIO",
    inserted: true,
    groupId: "choice",
    fieldMeta: { type: "radio", required: true, values: options(false, false) },
  },
  {
    type: "CHECKBOX",
    customText: "[0]",
    inserted: true,
    groupId: "ticks",
    fieldMeta: {
      type: "checkbox",
      required: true,
      validationRule: "Select at least",
      validationLength: 2,
      values: options(false, false),
    },
  },
  {
    type: "CHECKBOX",
    fieldMeta: { type: "checkbox", readOnly: true, values: options(true, true) },
  },
  {
    type: "TEXT",
    fieldMeta: {
      type: "text",
      readOnly: true,
      text: "Fixed term",
      characterLimit: 20,
      verticalAlign: "top",
      lineHeight: 2,
      letterSpacing: 1,
    },
  },
  {
    type: "DROPDOWN",
    fieldMeta: {
      type: "dropdown",
      readOnly: true,
      values: [{ value: "Red" }],
      defaultValue: "Red",
    },
  },
  { type: "NUMBER", fieldMeta: null },
  { type: "DATE", fieldMeta: { type: "date", overflow: "auto", textAlign: "center" } },
];

const findFields = async (envelopeId: string) =>
  await db.query.fields.findMany({
    columns: {
      id: true,
      type: true,
      customText: true,
      inserted: true,
      fieldMeta: true,
    },
    where: eq(fields.envelopeId, envelopeId),
    orderBy: asc(fields.positionY),
  });

describe("the migration that simplifies fields", () => {
  it("keeps every value, and turns removed fields into text and checkboxes", async () => {
    const { user, team } = await seedUser();

    const seedDocument = async () => {
      const { document } = await seedPendingDocumentWithFullFields({
        owner: user,
        teamId: team.id,
        recipients: [seedTestEmail()],
        fields: OLD_FIELDS.map(() => FieldType.TEXT),
      });

      return document.id;
    };

    const sentId = await seedDocument();
    const draftId = await seedDocument();

    await db
      .update(envelopes)
      .set({
        status: DocumentStatus.DRAFT,
      })
      .where(eq(envelopes.id, draftId));

    const seeded = [await findFields(sentId), await findFields(draftId)];

    // The database as it was before the migration.
    await db.execute(sql`ALTER TYPE "FieldType" ADD VALUE 'NUMBER'`);
    await db.execute(sql`ALTER TYPE "FieldType" ADD VALUE 'RADIO'`);
    await db.execute(sql`ALTER TYPE "FieldType" ADD VALUE 'DROPDOWN'`);
    await db.execute(sql`ALTER TABLE "Field" ADD COLUMN "externalId" varchar(255)`);
    await db.execute(sql`ALTER TABLE "Field" ADD COLUMN "groupId" varchar(255)`);

    for (const documentFields of seeded) {
      for (const [index, { id }] of documentFields.entries()) {
        const { type, customText = "", inserted = false, groupId, fieldMeta } = OLD_FIELDS[index];

        await db.execute(sql`
          UPDATE "Field" SET
            "type" = ${type}::"FieldType",
            "customText" = ${customText},
            "inserted" = ${inserted},
            "groupId" = ${groupId ?? null},
            "fieldMeta" = ${fieldMeta && JSON.stringify(fieldMeta)}::jsonb
          WHERE "id" = ${id}
        `);
      }
    }

    const migration = await readFile(
      path.join(import.meta.dirname, "migrations/20261224055629_simplify_fields.sql"),
      "utf8",
    );

    for (const statement of migration.split("--> statement-breakpoint")) {
      await db.execute(sql.raw(statement));
    }

    const sent = await findFields(sentId);
    const draft = await findFields(draftId);

    expect(sent.map(({ id: _id, ...field }) => field)).toEqual([
      {
        type: FieldType.TEXT,
        customText: "12.50",
        inserted: true,
        fieldMeta: { type: "text", label: "Amount", required: true },
      },
      {
        type: FieldType.TEXT,
        customText: "Blue",
        inserted: true,
        fieldMeta: { type: "text", fontSize: 14 },
      },
      {
        type: FieldType.CHECKBOX,
        customText: "[1]",
        inserted: true,
        fieldMeta: {
          type: "checkbox",
          required: true,
          direction: "horizontal",
          values: keptOptions,
          validationRule: "Select at most",
          validationLength: 1,
        },
      },
      {
        type: FieldType.CHECKBOX,
        customText: "",
        inserted: true,
        fieldMeta: {
          type: "checkbox",
          values: keptOptions,
          validationRule: "Select at most",
          validationLength: 1,
        },
      },
      {
        type: FieldType.CHECKBOX,
        customText: "[0]",
        inserted: true,
        fieldMeta: { type: "checkbox", values: keptOptions },
      },
      {
        type: FieldType.CHECKBOX,
        customText: "[0, 1]",
        inserted: true,
        fieldMeta: { type: "checkbox", values: keptOptions },
      },
      {
        type: FieldType.TEXT,
        customText: "Fixed term",
        inserted: true,
        fieldMeta: { type: "text" },
      },
      {
        type: FieldType.TEXT,
        customText: "Red",
        inserted: true,
        fieldMeta: { type: "text" },
      },
      {
        type: FieldType.TEXT,
        customText: "",
        inserted: false,
        fieldMeta: null,
      },
      {
        type: FieldType.DATE,
        customText: "",
        inserted: false,
        fieldMeta: { type: "date" },
      },
    ]);

    // Nobody has been shown a draft yet, so its read-only values are for the signer to fill in.
    expect(draft.slice(5, 8).map(({ inserted }) => inserted)).toEqual([false, false, false]);

    for (const { fieldMeta, ...field } of [...sent, ...draft]) {
      expect(
        ZFieldAndMetaSchema.safeParse({ ...field, fieldMeta: fieldMeta ?? undefined }).success,
      ).toBe(true);
    }
  });
});
