import { readFile } from "node:fs/promises";
import path from "node:path";

import { nanoid } from "@graffiti/shared/id.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "./client";
import {
  documentAuditLogs,
  documentDatas,
  envelopeItems,
  envelopes,
  fields,
  signatures,
  teamGlobalSettings,
} from "./schema/index";
import { seedPendingDocument } from "./seed/documents";
import { seedItemFile } from "./seed/files";
import { seedTestEmail, seedUser } from "./seed/users";
import { assertFound } from "./seed/utils";
import { restoreEnvelopeTypes } from "./testing/restore-envelope-types";
import { createTestDb } from "./testing/test-db";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const readContract = async (itemId: string) => {
  const item = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.id, itemId),
    }),
    "envelope item",
  );

  return assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, item.envelopeId),
      with: {
        documentMeta: true,
        envelopeItems: true,
        recipients: true,
        fields: {
          with: {
            signature: true,
          },
        },
      },
    }),
    "envelope",
  );
};

const readLogData = async (envelopeId: string) => {
  const logs = await db.query.documentAuditLogs.findMany({
    where: eq(documentAuditLogs.envelopeId, envelopeId),
  });

  return logs.map(({ data }) => data);
};

describe("the migration to one PDF per contract", () => {
  it("splits a contract with several PDFs, and keeps the certificate on where the history was", async () => {
    const { user, team } = await seedUser();

    // The database as it was before the migration.
    await restoreEnvelopeTypes();
    await db.execute(sql`ALTER TABLE "EnvelopeItem" DROP CONSTRAINT "EnvelopeItem_envelopeId_key"`);
    await db.execute(
      sql`CREATE INDEX "EnvelopeItem_envelopeId_idx" ON "EnvelopeItem" ("envelopeId")`,
    );
    await db.execute(sql`ALTER TABLE "EnvelopeItem" ADD COLUMN "order" integer NOT NULL DEFAULT 1`);
    await db.execute(
      sql`ALTER TABLE "TeamGlobalSettings" ADD COLUMN "includeAuditLog" boolean NOT NULL DEFAULT false`,
    );

    const { id: plainId } = await seedPendingDocument(user, team.id, [seedTestEmail()]);
    const { id: envelopeId } = await seedPendingDocument(user, team.id, [
      seedTestEmail(),
      seedTestEmail(),
    ]);

    await db
      .update(envelopes)
      .set({
        title: "Lift contract",
        status: DocumentStatus.COMPLETED,
        qrToken: "qr_original",
      })
      .where(eq(envelopes.id, envelopeId));

    const [item] = await db.query.envelopeItems.findMany({
      where: eq(envelopeItems.envelopeId, envelopeId),
    });
    const before = await readContract(item.id);
    const [, signer] = before.recipients;

    const [documentData] = await db
      .insert(documentDatas)
      .values({
        data: "second.pdf",
        initialData: "second.pdf",
      })
      .returning();
    const fileId = await seedItemFile({
      teamId: team.id,
      uploadedById: user.id,
      name: "Schedule",
      storageKey: "second.pdf",
    });

    await db.execute(sql`
      INSERT INTO "EnvelopeItem" ("id", "title", "documentDataId", "envelopeId", "fileId", "order")
      VALUES ('item_second', 'Schedule', ${documentData.id}, ${envelopeId}, ${fileId}, 2)
    `);

    const [field] = await db
      .insert(fields)
      .values({
        envelopeId,
        envelopeItemId: "item_second",
        recipientId: signer.id,
        type: "SIGNATURE",
        page: 1,
        customText: "",
        inserted: true,
      })
      .returning();

    await db.insert(signatures).values({
      fieldId: field.id,
      recipientId: signer.id,
      typedSignature: "Signer",
    });
    await db.insert(documentAuditLogs).values({
      id: nanoid(),
      envelopeId,
      type: "DOCUMENT_RECIPIENT_COMPLETED",
      data: { recipientId: signer.id, recipientEmail: signer.email },
    });
    await db
      .update(teamGlobalSettings)
      .set({
        includeSigningCertificate: false,
      })
      .where(eq(teamGlobalSettings.id, team.teamGlobalSettingsId));
    await db.execute(
      sql`UPDATE "TeamGlobalSettings" SET "includeAuditLog" = true WHERE "id" = ${team.teamGlobalSettingsId}`,
    );

    const plainBefore = await db.query.envelopes.findFirst({ where: eq(envelopes.id, plainId) });

    const migration = await readFile(
      path.join(import.meta.dirname, "migrations/20261224063426_one_pdf_per_contract.sql"),
      "utf8",
    );

    for (const statement of migration.split("--> statement-breakpoint")) {
      await db.execute(sql.raw(statement));
    }

    expect(await readContract(item.id)).toEqual(before);

    const split = await readContract("item_second");
    const splitSigner = assertFound(
      split.recipients.find(({ email }) => email === signer.email),
      "signer",
    );

    expect(split).toMatchObject({
      title: "Lift contract - Schedule",
      status: DocumentStatus.COMPLETED,
      envelopeItems: [{ id: "item_second" }],
      fields: [
        {
          id: field.id,
          recipientId: splitSigner.id,
          signature: { recipientId: splitSigner.id, typedSignature: "Signer" },
        },
      ],
    });
    expect(split.id).toMatch(/^envelope_[a-z]{16}$/);
    expect(split.qrToken).toMatch(/^qr_/);
    expect(split.qrToken).not.toBe("qr_original");
    expect(split.recipients.map(({ email }) => email).toSorted()).toEqual(
      before.recipients.map(({ email }) => email).toSorted(),
    );
    expect(
      new Set([...before.recipients, ...split.recipients].map(({ token }) => token)).size,
    ).toBe(4);
    expect(await readLogData(split.id)).toEqual([
      { recipientId: splitSigner.id, recipientEmail: signer.email },
    ]);
    expect(await readLogData(envelopeId)).toEqual([
      { recipientId: signer.id, recipientEmail: signer.email },
    ]);

    expect(await db.query.envelopes.findFirst({ where: eq(envelopes.id, plainId) })).toEqual(
      plainBefore,
    );
    expect(await db.query.envelopes.findMany()).toHaveLength(3);
    expect(
      await db.query.teamGlobalSettings.findFirst({
        where: eq(teamGlobalSettings.id, team.teamGlobalSettingsId),
      }),
    ).toMatchObject({ includeSigningCertificate: true });
  });
});
