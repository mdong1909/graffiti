import { readFile } from "node:fs/promises";
import path from "node:path";

import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "./client";
import { documentDatas, envelopeItems, envelopes } from "./schema/index";
import { seedPendingDocument } from "./seed/documents";
import { seedTestEmail, seedUser } from "./seed/users";
import { createTestDb } from "./testing/test-db";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

type SeedOptions = {
  status?: DocumentStatus;
  signatureLevel?: string;
  hasContent?: boolean;
};

describe("the migration that removes page contents", () => {
  it("seals a contract still out from the file its contents were drawn into", async () => {
    const { user, team } = await seedUser();

    // The database as it was before the migration.
    await db.execute(sql`
      CREATE TABLE "DataContent" ("id" text PRIMARY KEY, "data" text NOT NULL, "metadata" jsonb NOT NULL)
    `);
    await db.execute(sql`
      CREATE TABLE "EnvelopeContent" (
        "id" text PRIMARY KEY,
        "envelopeId" text NOT NULL REFERENCES "Envelope"("id"),
        "envelopeItemId" text NOT NULL REFERENCES "EnvelopeItem"("id"),
        "contentMeta" jsonb NOT NULL,
        "dataContentId" text REFERENCES "DataContent"("id")
      )
    `);

    const seedDocument = async ({
      status = DocumentStatus.PENDING,
      signatureLevel = "SES",
      hasContent = true,
    }: SeedOptions = {}) => {
      const { id } = await seedPendingDocument(user, team.id, [seedTestEmail()]);
      const [item] = await db.query.envelopeItems.findMany({
        where: eq(envelopeItems.envelopeId, id),
      });

      await db
        .update(envelopes)
        .set({
          status,
          signatureLevel,
        })
        .where(eq(envelopes.id, id));
      await db
        .update(documentDatas)
        .set({
          data: "current.pdf",
          initialData: "uploaded.pdf",
        })
        .where(eq(documentDatas.id, item.documentDataId));

      if (hasContent) {
        await db.execute(sql`
          INSERT INTO "EnvelopeContent" ("id", "envelopeId", "envelopeItemId", "contentMeta")
          VALUES (${`content_${id}`}, ${id}, ${item.id}, '{"type": "text"}'::jsonb)
        `);
      }

      return item.documentDataId;
    };

    const seeded = {
      pending: await seedDocument(),
      pendingWithoutContents: await seedDocument({ hasContent: false }),
      pendingWithCertificate: await seedDocument({ signatureLevel: "QES" }),
      draft: await seedDocument({ status: DocumentStatus.DRAFT }),
      completed: await seedDocument({ status: DocumentStatus.COMPLETED }),
    };

    const migration = await readFile(
      path.join(import.meta.dirname, "migrations/20261224061426_remove_page_contents.sql"),
      "utf8",
    );

    for (const statement of migration.split("--> statement-breakpoint")) {
      await db.execute(sql.raw(statement));
    }

    const files = await Promise.all(
      Object.entries(seeded).map(async ([name, id]) => {
        const file = await db.query.documentDatas.findFirst({
          where: eq(documentDatas.id, id),
        });

        return [name, file?.initialData];
      }),
    );

    expect(Object.fromEntries(files)).toEqual({
      pending: "current.pdf",
      pendingWithoutContents: "uploaded.pdf",
      pendingWithCertificate: "uploaded.pdf",
      draft: "uploaded.pdf",
      completed: "uploaded.pdf",
    });
  });
});
