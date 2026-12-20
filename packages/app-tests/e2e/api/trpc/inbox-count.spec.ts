import { DocumentStatus, ReadStatus } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { recipients } from '@graffiti/db/schema';
import {
  seedCancelledDocument,
  seedCompletedDocument,
  seedDraftDocument,
  seedPendingDocument,
} from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { NEXT_PUBLIC_WEBAPP_URL } from '@graffiti/lib/constants/app';
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { eq } from 'drizzle-orm';

import { apiSignin } from '../../fixtures/authentication';

const WEBAPP_BASE_URL = NEXT_PUBLIC_WEBAPP_URL();

const trpcInboxCount = async (page: Page, readStatus: ReadStatus) => {
  const inputParam = encodeURIComponent(JSON.stringify({ json: { readStatus } }));
  const url = `${WEBAPP_BASE_URL}/api/trpc/document.inbox.getCount?input=${inputParam}`;

  const res = await page.context().request.get(url);

  expect(res.ok()).toBeTruthy();

  return ((await res.json()).result.data.json as { count: number }).count;
};

test('should only count unread documents the recipient can still act on', async ({ page }) => {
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

  await apiSignin({ page, email: recipient.email });

  // Pending and completed only. Draft, rejected and cancelled can never be opened
  // to clear their unread state, so they would pin the badge forever.
  expect(await trpcInboxCount(page, ReadStatus.NOT_OPENED)).toBe(2);
});
