import { readFile } from "node:fs/promises";
import path from "node:path";

import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "./client";
import { fields, recipients, teamGlobalSettings, teams } from "./schema/index";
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

const findRole = async (recipientId: number) =>
  assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, recipientId),
    }),
    "recipient",
  ).role;

describe("the migration that removes the approver and assistant roles", () => {
  it("makes those with fields signers and the rest viewers, defaults included", async () => {
    const { user, team } = await seedUser();
    const { recipients: seeded } = await seedPendingDocumentWithFullFields({
      owner: user,
      teamId: team.id,
      recipients: [seedTestEmail(), seedTestEmail(), seedTestEmail(), seedTestEmail()],
    });
    const [withFields, withoutFields, assistant, copied] = seeded;
    const { teamGlobalSettingsId } = assertFound(
      await db.query.teams.findFirst({
        where: eq(teams.id, team.id),
      }),
      "team",
    );

    await db.delete(fields).where(eq(fields.recipientId, withoutFields.id));
    await db.execute(sql`ALTER TYPE "RecipientRole" ADD VALUE 'APPROVER'`);
    await db.execute(sql`ALTER TYPE "RecipientRole" ADD VALUE 'ASSISTANT'`);
    await db.execute(
      sql`UPDATE "Recipient" SET "role" = 'APPROVER' WHERE "id" IN (${withFields.id}, ${withoutFields.id})`,
    );
    await db.delete(fields).where(eq(fields.recipientId, assistant.id));
    await db.execute(sql`UPDATE "Recipient" SET "role" = 'ASSISTANT' WHERE "id" = ${assistant.id}`);
    await db
      .update(recipients)
      .set({
        role: RecipientRole.CC,
      })
      .where(eq(recipients.id, copied.id));
    await db.execute(sql`
      UPDATE "TeamGlobalSettings"
      SET "defaultRecipients" = '[
        {"email": "a@example.com", "name": "A", "role": "CC"},
        {"email": "b@example.com", "name": "B", "role": "APPROVER"},
        {"email": "c@example.com", "name": "C", "role": "ASSISTANT"}
      ]'
      WHERE "id" = ${teamGlobalSettingsId}
    `);

    const migration = await readFile(
      path.join(
        import.meta.dirname,
        "migrations/20261223152334_remove_approver_and_assistant_roles.sql",
      ),
      "utf8",
    );

    for (const statement of migration.split("--> statement-breakpoint")) {
      await db.execute(sql.raw(statement));
    }

    expect(await findRole(withFields.id)).toBe("SIGNER");
    expect(await findRole(withoutFields.id)).toBe("VIEWER");
    expect(await findRole(assistant.id)).toBe("VIEWER");
    expect(await findRole(copied.id)).toBe("CC");
    expect(
      await db.query.teamGlobalSettings.findFirst({
        where: eq(teamGlobalSettings.id, teamGlobalSettingsId),
      }),
    ).toMatchObject({
      defaultRecipients: [
        { email: "a@example.com", name: "A", role: "CC" },
        { email: "b@example.com", name: "B", role: "VIEWER" },
        { email: "c@example.com", name: "C", role: "VIEWER" },
      ],
    });
  });
});
