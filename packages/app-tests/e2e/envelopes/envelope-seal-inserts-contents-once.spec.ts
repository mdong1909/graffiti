import { DocumentStatus, RecipientRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { envelopeItems, envelopes, recipients } from '@graffiti/db/schema';
import { seedBlankDocument } from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { EnvelopeContentShapeType, EnvelopeContentType } from '@graffiti/lib/types/envelope-content-meta';
import type { TEnvelopeContentMetaInput } from '@graffiti/lib/types/envelope-content-meta';
import { nanoid } from '@graffiti/lib/universal/id';
import { eq } from 'drizzle-orm';
import { getAppUrl } from '../fixtures/app-url';
import { getStoredFile } from '../fixtures/stored-file';
import { expect, test } from '../fixtures/test';
import type { Page } from '../fixtures/test';

import { apiSignin, WEBAPP_ORIGIN_HEADERS } from '../fixtures/authentication';
import { channelAtOpacity, samplePixelAtBoxCentre } from '../fixtures/pdf-pixels';

const WEBAPP_BASE_URL = getAppUrl();

/**
 * Contents are inserted into the PDF on send. The seal must then sign those
 * bytes as they are, not draw the contents a second time on top of them.
 *
 * A translucent fill makes a second draw measurable: two 40% layers of the
 * same colour compound to 64%, which reads as a much darker pixel.
 */

const FILL_OPACITY = 0.4;

const translucentGreen: TEnvelopeContentMetaInput = {
  type: EnvelopeContentType.SHAPE,
  shape: EnvelopeContentShapeType.RECTANGLE,
  page: 1,
  rotation: 0,
  positionX: 20,
  positionY: 20,
  width: 40,
  height: 30,
  // Pure green so red and blue are driven entirely by the opacity. The stroke
  // sits at the edge and the sample is taken at the centre, so it is ignored.
  fillColor: '#00ff00',
  fillOpacity: FILL_OPACITY,
};

const SINGLE_DRAW = channelAtOpacity(FILL_OPACITY);
const DOUBLE_DRAW = channelAtOpacity(1 - (1 - FILL_OPACITY) ** 2);

const setupEnvelopeWithContent = async (page: Page) => {
  const { user, team } = await seedUser();
  const document = await seedBlankDocument(user, team.id, { internalVersion: 2 });

  await apiSignin({ page, email: user.email, redirectPath: `/t/${team.url}/documents` });

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
      with: {
        envelopeItems: {
          with: {
            documentData: true,
          },
        },
      },
    }),
    'envelope',
  );

  const envelopeItem = envelope.envelopeItems[0];

  const addContent = await page.context().request.post(`${WEBAPP_BASE_URL}/api/trpc/envelope.content.set`, {
    headers: { ...WEBAPP_ORIGIN_HEADERS, 'content-type': 'application/json', 'x-team-id': team.id.toString() },
    data: JSON.stringify({
      json: {
        envelopeId: envelope.id,
        contents: [{ envelopeItemId: envelopeItem.id, contentMeta: translucentGreen, dataContentId: null }],
      },
    }),
  });

  expect(addContent.ok()).toBeTruthy();

  // A CC-only envelope has nobody left to act, so sending it seals it at
  // once - through the real seal job, on the bytes the send just wrote.
  await db.insert(recipients).values({
    envelopeId: envelope.id,
    email: `cc-${nanoid(8)}@example.com`,
    name: 'Copied',
    token: nanoid(),
    role: RecipientRole.CC,
  });

  return { envelope, envelopeItem, teamId: team.id };
};

test('sealing does not draw the contents a second time', async ({ page }) => {
  const { envelope, envelopeItem, teamId } = await setupEnvelopeWithContent(page);

  const sent = await page.context().request.post(`${WEBAPP_BASE_URL}/api/trpc/envelope.distribute`, {
    headers: { ...WEBAPP_ORIGIN_HEADERS, 'content-type': 'application/json', 'x-team-id': teamId.toString() },
    data: JSON.stringify({ json: { envelopeId: envelope.id } }),
  });

  expect(sent.ok()).toBeTruthy();

  await expect
    .poll(
      async () =>
        assertFound(
          await db.query.envelopes.findFirst({
            where: eq(envelopes.id, envelope.id),
          }),
          'envelope',
        ).status,
      {
        timeout: 30_000,
      },
    )
    .toBe(DocumentStatus.COMPLETED);

  const sealed = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.id, envelopeItem.id),
      with: {
        documentData: true,
      },
    }),
    'envelope item',
  );

  const sealedBytes = await getStoredFile(sealed.documentData);
  const pixel = await samplePixelAtBoxCentre(sealedBytes, translucentGreen);

  // Green stays saturated either way; red and blue tell the two apart.
  expect(pixel.g).toBeGreaterThan(240);
  expect(pixel.r).toBeGreaterThan((SINGLE_DRAW + DOUBLE_DRAW) / 2);
  expect(pixel.b).toBeGreaterThan((SINGLE_DRAW + DOUBLE_DRAW) / 2);

  // The original upload never had the content drawn on it at all.
  const originalBytes = await getStoredFile({
    data: sealed.documentData.initialData,
  });
  const originalPixel = await samplePixelAtBoxCentre(originalBytes, translucentGreen);

  expect(originalPixel).toEqual({ r: 255, g: 255, b: 255 });
});
