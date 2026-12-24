import { readFile } from "node:fs/promises";
import path from "node:path";

import { DocumentStatus, FieldType } from "@graffiti/shared/records/enums.ts";
import { FIELD_SIGNATURE_META_DEFAULT_VALUES } from "@graffiti/shared/types/field-meta.ts";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "./client";
import { envelopes, fields } from "./schema/index";
import { seedDraftDocument, seedPendingDocument } from "./seed/documents";
import { seedTestEmail, seedUser } from "./seed/users";
import { restoreEnvelopeTypes } from "./testing/restore-envelope-types";
import { createTestDb } from "./testing/test-db";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const readMigration = async () =>
  (
    await readFile(
      path.join(import.meta.dirname, "migrations/20261224064902_remove_signing_leftovers.sql"),
      "utf8",
    )
  ).split("--> statement-breakpoint");

const FIELD_TYPE_BEFORE = [
  `ALTER TABLE "Field" ALTER COLUMN "type" SET DATA TYPE text`,
  `DROP TYPE "FieldType"`,
  `CREATE TYPE "FieldType" AS ENUM('SIGNATURE', 'FREE_SIGNATURE', 'INITIALS', 'NAME', 'EMAIL', 'DATE', 'TEXT', 'CHECKBOX')`,
  `ALTER TABLE "Field" ALTER COLUMN "type" SET DATA TYPE "FieldType" USING "type"::"FieldType"`,
];

describe("the migration that removes what is left of signing's extras", () => {
  it("keeps a template as a draft, and a free signature as a signature", async () => {
    const { user, team } = await seedUser();
    const template = await seedDraftDocument(user, team.id, [seedTestEmail()]);
    const contract = await seedPendingDocument(user, team.id, [seedTestEmail()]);

    // The database as it was before the migration.
    await restoreEnvelopeTypes();

    for (const statement of FIELD_TYPE_BEFORE) {
      await db.execute(sql.raw(statement));
    }

    await db.execute(
      sql`UPDATE "Envelope" SET "type" = 'TEMPLATE', "source" = 'TEMPLATE' WHERE "id" = ${template.id}`,
    );
    await db.execute(
      sql`UPDATE "Field" SET "type" = 'FREE_SIGNATURE', "fieldMeta" = NULL WHERE "envelopeId" = ${contract.id}`,
    );

    const signatureCount = await db.$count(fields, eq(fields.envelopeId, contract.id));

    for (const statement of await readMigration()) {
      await db.execute(sql.raw(statement));
    }

    const kept = await db.query.envelopes.findMany({
      columns: {
        id: true,
        status: true,
      },
      where: eq(envelopes.teamId, team.id),
    });

    expect(new Map(kept.map(({ id, status }) => [id, status]))).toEqual(
      new Map([
        [template.id, DocumentStatus.DRAFT],
        [contract.id, DocumentStatus.PENDING],
      ]),
    );

    const migrated = await db.query.fields.findMany({
      columns: {
        type: true,
        fieldMeta: true,
      },
      where: eq(fields.envelopeId, contract.id),
    });

    expect(signatureCount).toBeGreaterThan(0);
    expect(migrated).toEqual(
      Array.from({ length: signatureCount }, () => ({
        type: FieldType.SIGNATURE,
        fieldMeta: FIELD_SIGNATURE_META_DEFAULT_VALUES,
      })),
    );
  });
});
