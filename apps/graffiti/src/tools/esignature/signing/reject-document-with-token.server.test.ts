import { SigningStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { recipients } from "../../../../db/schema/index";
import { seedPendingDocument } from "../../../../db/seed/documents";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { rejectDocumentWithToken } from "./reject-document-with-token.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

describe("rejectDocumentWithToken", () => {
  it("rejects a pending document, and only once", async () => {
    const { user: owner, team } = await seedUser();
    const document = await seedPendingDocument(owner, team.id, [seedTestEmail()]);
    const [recipient] = document.recipients;

    const reject = async () =>
      await rejectDocumentWithToken({
        token: recipient.token,
        id: {
          type: "envelopeId",
          id: document.id,
        },
        reason: "Incorrect payment terms",
      });

    const findRecipient = async () =>
      await db.query.recipients.findFirst({
        where: eq(recipients.id, recipient.id),
      });

    await reject();
    expect(await findRecipient()).toMatchObject({
      signingStatus: SigningStatus.REJECTED,
      rejectionReason: "Incorrect payment terms",
    });

    await expect(reject()).rejects.toMatchObject({ code: "INVALID_REQUEST" });
  });
});
