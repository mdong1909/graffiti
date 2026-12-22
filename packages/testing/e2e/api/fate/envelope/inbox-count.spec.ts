import { DocumentStatus, ReadStatus } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { recipients } from "@graffiti/db/schema";
import {
  seedCancelledDocument,
  seedCompletedDocument,
  seedDraftDocument,
  seedPendingDocument,
} from "@graffiti/db/seed/documents";
import { seedUser } from "@graffiti/db/seed/users";
import { eq } from "drizzle-orm";

import { apiSignin } from "../../../fixtures/authentication";
import { callFate } from "../../../fixtures/fate";
import type { Page } from "../../../fixtures/test";
import { expect, test } from "../../../fixtures/test";

const inboxCount = async (page: Page, readStatus: ReadStatus) => {
  const result = await callFate(page, {
    kind: "query",
    name: "inboxCount",
    args: {
      readStatus,
    },
    select: ["count"],
  });

  expect(result.ok, JSON.stringify(result)).toBeTruthy();

  return (result.ok ? (result.data as { count: number }) : { count: -1 }).count;
};

test("should only count unread documents the recipient can still act on", async ({ page }) => {
  const { user: sender, team: senderTeam } = await seedUser();
  const { user: recipient } = await seedUser();

  await seedPendingDocument(sender, senderTeam.id, [recipient]);
  await seedCompletedDocument(sender, senderTeam.id, [recipient]);
  await seedCancelledDocument(sender, senderTeam.id, [recipient]);
  await seedDraftDocument(sender, senderTeam.id, [recipient]);

  await seedPendingDocument(sender, senderTeam.id, [recipient], {
    createDocumentOptions: { status: DocumentStatus.REJECTED },
  });

  await db
    .update(recipients)
    .set({
      readStatus: ReadStatus.NOT_OPENED,
    })
    .where(eq(recipients.email, recipient.email));

  await apiSignin({ page, email: recipient.email, redirectPath: null });

  // Pending and completed only. Draft, rejected and cancelled can never be opened
  // to clear their unread state, so they would pin the badge forever.
  expect(await inboxCount(page, ReadStatus.NOT_OPENED)).toBe(2);
});
