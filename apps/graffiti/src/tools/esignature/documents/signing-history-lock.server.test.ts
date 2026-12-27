import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { documentAuditLogs, estates } from "../../../../db/schema/index";
import { createTestDb } from "../../../../db/testing/test-db";
import { seedEditorDocument } from "../testing/editor-document.server";
import { deleteDraftDocument } from "./delete-draft-document.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const seedLog = async () => {
  const { envelopeId, team } = await seedEditorDocument();
  const [log] = await db
    .insert(documentAuditLogs)
    .values({
      envelopeId,
      type: "DOCUMENT_CREATED",
      data: {
        title: "Lift contract",
      },
      ipAddress: "203.0.113.7",
    })
    .returning();

  return { envelopeId, team, log };
};

const findLog = async (id: string) =>
  await db.query.documentAuditLogs.findFirst({
    where: eq(documentAuditLogs.id, id),
  });

const REFUSED = { cause: { message: "The signing history cannot be changed or deleted" } };

describe("the signing history", () => {
  it("refuses to be changed, moved to another document or deleted", async () => {
    const { log } = await seedLog();
    const row = eq(documentAuditLogs.id, log.id);

    await expect(
      db.update(documentAuditLogs).set({ ipAddress: "198.51.100.1" }).where(row),
    ).rejects.toMatchObject(REFUSED);
    await expect(
      db.update(documentAuditLogs).set({ envelopeId: null }).where(row),
    ).rejects.toMatchObject(REFUSED);
    await expect(db.delete(documentAuditLogs).where(row)).rejects.toMatchObject(REFUSED);

    expect(await findLog(log.id)).toEqual(log);
  });

  it("outlives a deleted draft and a deleted team, without the document's id", async () => {
    const draft = await seedLog();
    const teamwork = await seedLog();

    await deleteDraftDocument(draft.envelopeId);
    await db.delete(estates).where(eq(estates.id, teamwork.team.id));

    expect(await findLog(draft.log.id)).toEqual({ ...draft.log, envelopeId: null });
    expect(await findLog(teamwork.log.id)).toEqual({ ...teamwork.log, envelopeId: null });
  });
});
