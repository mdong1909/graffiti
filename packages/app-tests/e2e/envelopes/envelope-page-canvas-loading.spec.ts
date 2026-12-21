import { db } from '@graffiti/db/node';
import { envelopes } from '@graffiti/db/schema';
import { seedBlankDocument } from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { eq } from 'drizzle-orm';
import { apiSignInAs } from '../fixtures/api-seeds';
import { attachContentImage } from '../fixtures/content-image';
import { expect, test } from '../fixtures/test';

import { apiSignin } from '../fixtures/authentication';

/**
 * A page and everything drawn on it appear together. The page image is held
 * back until the content images are loaded too, so a page is never shown in a
 * half drawn state.
 *
 * Contents are only drawn in the browser while the document is a draft. Once
 * it is sent they are part of the PDF, so the signing page loads no content
 * images at all.
 */

const IMAGE_LOAD_MS = 4000;

test('a page waiting on its content images shows a loader', async ({ page }) => {
  const { user, team } = await seedUser();

  const document = await seedBlankDocument(user, team.id, { internalVersion: 2 });

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
      with: {
        envelopeItems: true,
      },
    }),
    'envelope',
  );

  const api = await apiSignInAs(user, team);

  await attachContentImage(api, {
    envelopeId: envelope.id,
    envelopeItemId: envelope.envelopeItems[0].id,
  });

  await page.route('**/dataContent/**/image', async (route) => {
    await new Promise((resolve) => {
      setTimeout(resolve, IMAGE_LOAD_MS);
    });

    await route.continue();
  });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/documents/${envelope.id}/edit?step=addFields`,
  });

  const pageLoader = page.getByTestId('page-loader').first();
  const pageImage = page.locator('img[alt=""]').first();

  // While the content image is on its way, neither the page nor its contents
  // are shown.
  await expect(pageLoader).toBeVisible();
  await expect(pageImage).not.toBeVisible();
  await expect(page.locator('.konva-container canvas')).toHaveCount(0);

  // Once it lands they appear together.
  await expect(pageImage).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.konva-container canvas').first()).toBeVisible();
  await expect(pageLoader).toHaveCount(0);
});
