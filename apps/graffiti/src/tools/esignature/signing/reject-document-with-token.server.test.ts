import { SigningStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { documentMetas, recipients } from "../../../../db/schema/index";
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
  it("rejects only while the document's settings allow it", async () => {
    const { user: owner, team } = await seedUser();
    const document = await seedPendingDocument(owner, team.id, [seedTestEmail()]);
    const [recipient] = document.recipients;

    const allowRejection = async (allowDocumentRejection: boolean) => {
      await db
        .update(documentMetas)
        .set({
          allowDocumentRejection,
        })
        .where(eq(documentMetas.id, document.documentMetaId));
    };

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

    await allowRejection(false);
    await expect(reject()).rejects.toMatchObject({ code: "INVALID_REQUEST" });
    expect(await findRecipient()).toEqual(recipient);

    await allowRejection(true);
    await reject();
    expect(await findRecipient()).toMatchObject({
      signingStatus: SigningStatus.REJECTED,
      rejectionReason: "Incorrect payment terms",
    });
  });
});
