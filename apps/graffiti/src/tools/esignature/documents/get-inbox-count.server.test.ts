import { DocumentStatus, ReadStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { recipients } from "../../../../db/schema/index";
import {
  seedCancelledDocument,
  seedCompletedDocument,
  seedDraftDocument,
  seedPendingDocument,
} from "../../../../db/seed/documents";
import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs } from "../../../server/fate/call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

describe("inboxCount", () => {
  it("counts only the unread documents the recipient can still act on", async () => {
    const { user: sender, team } = await seedUser();
    const { user: recipient } = await seedUser();

    await seedPendingDocument(sender, team.id, ["someone-else@test.graffiti.test"]);
    await seedPendingDocument(sender, team.id, [recipient]);
    await seedCompletedDocument(sender, team.id, [recipient]);
    await seedCancelledDocument(sender, team.id, [recipient]);
    await seedDraftDocument(sender, team.id, [recipient]);
    await seedPendingDocument(sender, team.id, [recipient], {
      createDocumentOptions: { status: DocumentStatus.REJECTED },
    });
    await db.update(recipients).set({
      readStatus: ReadStatus.NOT_OPENED,
    });

    const opened = await seedPendingDocument(sender, team.id, [recipient]);

    await db
      .update(recipients)
      .set({
        readStatus: ReadStatus.OPENED,
      })
      .where(eq(recipients.envelopeId, opened.id));

    expect(
      await callFateAs(recipient.id, {
        kind: "query",
        name: "inboxCount",
        args: {
          readStatus: ReadStatus.NOT_OPENED,
        },
        select: ["count"],
      }),
    ).toMatchObject({ ok: true, data: { count: 2 } });
  });
});
