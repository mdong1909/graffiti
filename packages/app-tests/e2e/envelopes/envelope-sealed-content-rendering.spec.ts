import { DocumentStatus } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { envelopes } from '@graffiti/db/schema';
import { seedPendingDocument } from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { eq } from 'drizzle-orm';
import type Konva from 'konva';
import { apiSignInAs } from '../fixtures/api-seeds';
import { attachContentImage } from '../fixtures/content-image';
import { expect, test } from '../fixtures/test';
import type { Page } from '../fixtures/test';

import { apiSignin } from '../fixtures/authentication';
import { getPageCanvas } from '../fixtures/contents';

/**
 * A sealed envelope has its contents imprinted on the PDF, so their images
 * are never loaded. The page must still render, otherwise the fields drawn
 * alongside them disappear too.
 */

const seedSealedDocumentWithImageContent = async () => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, [user], { internalVersion: 2 });

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
      with: {
        envelopeItems: true,
      },
    }),
    'envelope',
  );

  // The upload route only accepts an image while the envelope is a draft.
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.DRAFT,
    })
    .where(eq(envelopes.id, envelope.id));

  const api = await apiSignInAs(user, team);

  await attachContentImage(api, {
    envelopeId: envelope.id,
    envelopeItemId: envelope.envelopeItems[0].id,
  });

  // Rejecting seals the envelope, and unlike completing it the fields are
  // still meant to be drawn.
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.REJECTED,
    })
    .where(eq(envelopes.id, envelope.id));

  return { user, team, documentId: document.id };
};

const countFieldGroups = async (page: Page) =>
  await page.evaluate(() => {
    const konva = (window as unknown as { Konva: typeof Konva }).Konva;
    const stage = konva.stages.find((currentStage) => currentStage.attrs.id === 'page-1');

    return stage?.find('.field-group').length ?? 0;
  });

test('a rejected document with an image content still draws its fields', async ({ page }) => {
  const { user, team, documentId } = await seedSealedDocumentWithImageContent();

  await apiSignin({ page, email: user.email, redirectPath: `/t/${team.url}/documents/${documentId}` });

  await expect(getPageCanvas(page)).toBeVisible();
  await expect.poll(() => countFieldGroups(page)).toBeGreaterThan(0);
});
