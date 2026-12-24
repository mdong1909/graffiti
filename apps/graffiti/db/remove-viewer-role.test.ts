import { readFile } from "node:fs/promises";
import path from "node:path";

import { DocumentStatus, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { asc, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "./client";
import { envelopes, recipients, teamGlobalSettings, teams } from "./schema/index";
import { seedPendingDocumentWithFullFields } from "./seed/documents";
import { seedTestEmail, seedUser } from "./seed/users";
import { assertFound } from "./seed/utils";
import { createTestDb } from "./testing/test-db";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const findRecipients = async (envelopeId: string) =>
  await db.query.recipients.findMany({
    columns: {
      role: true,
      signingStatus: true,
      sendStatus: true,
    },
    where: eq(recipients.envelopeId, envelopeId),
    orderBy: asc(recipients.id),
  });

describe("the migration that removes the viewer role", () => {
  it("gives viewers a copy of a draft, and keeps those on a sent document in its order", async () => {
    const { user, team } = await seedUser();

    const seedWithViewer = async () => {
      const { document, recipients: seeded } = await seedPendingDocumentWithFullFields({
        owner: user,
        teamId: team.id,
        recipients: [seedTestEmail(), seedTestEmail()],
        fields: [],
      });

      return { envelopeId: document.id, viewerId: seeded[1].id };
    };

    const draft = await seedWithViewer();
    const sent = await seedWithViewer();

    await db
      .update(envelopes)
      .set({
        status: DocumentStatus.DRAFT,
      })
      .where(eq(envelopes.id, draft.envelopeId));
    await db
      .update(recipients)
      .set({
        sendStatus: "NOT_SENT",
      })
      .where(eq(recipients.envelopeId, draft.envelopeId));

    const { teamGlobalSettingsId } = assertFound(
      await db.query.teams.findFirst({
        where: eq(teams.id, team.id),
      }),
      "team",
    );

    // The database as it was before the migration.
    await db.execute(sql`ALTER TYPE "RecipientRole" ADD VALUE 'VIEWER'`);
    await db.execute(
      sql`ALTER TABLE "DocumentMeta" ADD COLUMN "allowDictateNextSigner" boolean DEFAULT false NOT NULL`,
    );
    await db.execute(
      sql`UPDATE "Recipient" SET "role" = 'VIEWER' WHERE "id" IN (${draft.viewerId}, ${sent.viewerId})`,
    );
    await db.execute(sql`
      UPDATE "TeamGlobalSettings"
      SET "defaultRecipients" = '[
        {"email": "a@example.com", "name": "A", "role": "SIGNER"},
        {"email": "b@example.com", "name": "B", "role": "VIEWER"}
      ]'
      WHERE "id" = ${teamGlobalSettingsId}
    `);

    const migration = await readFile(
      path.join(import.meta.dirname, "migrations/20261224054009_remove_viewer_role.sql"),
      "utf8",
    );

    for (const statement of migration.split("--> statement-breakpoint")) {
      await db.execute(sql.raw(statement));
    }

    expect(await findRecipients(draft.envelopeId)).toEqual([
      { role: RecipientRole.SIGNER, signingStatus: "NOT_SIGNED", sendStatus: "NOT_SENT" },
      { role: RecipientRole.CC, signingStatus: "SIGNED", sendStatus: "SENT" },
    ]);
    expect(await findRecipients(sent.envelopeId)).toEqual([
      { role: RecipientRole.SIGNER, signingStatus: "NOT_SIGNED", sendStatus: "SENT" },
      { role: RecipientRole.SIGNER, signingStatus: "NOT_SIGNED", sendStatus: "SENT" },
    ]);
    expect(
      await db.query.teamGlobalSettings.findFirst({
        where: eq(teamGlobalSettings.id, teamGlobalSettingsId),
      }),
    ).toMatchObject({
      defaultRecipients: [
        { email: "a@example.com", name: "A", role: "SIGNER" },
        { email: "b@example.com", name: "B", role: "CC" },
      ],
    });
  });
});
