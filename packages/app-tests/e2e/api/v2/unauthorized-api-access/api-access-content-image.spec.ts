import { NEXT_PUBLIC_WEBAPP_URL } from '@documenso/lib/constants/app';
import { createDataContentImage } from '@documenso/lib/server-only/data-content/create-data-content-image';
import { EnvelopeContentType, ZEnvelopeContentMetaSchema } from '@documenso/lib/types/envelope-content-meta';
import { generateDatabaseId } from '@documenso/lib/universal/id';
import { prisma } from '@documenso/prisma';
import { seedDraftDocument } from '@documenso/prisma/seed/documents';
import { seedUser } from '@documenso/prisma/seed/users';
import { expect, test } from '@playwright/test';

import { apiSignin } from '../../../fixtures/authentication';
import { createImageFile } from '../../../fixtures/contents';

const WEBAPP_BASE_URL = NEXT_PUBLIC_WEBAPP_URL();

test.describe.configure({
  mode: 'parallel',
});

const contentImageUrl = (envelopeId: string, dataContentId: string) =>
  `${WEBAPP_BASE_URL}/api/files/envelope/${envelopeId}/dataContent/${dataContentId}/image`;

/**
 * An owner with a draft document holding one image content.
 */
const seedOwnerWithImageContent = async () => {
  const owner = await seedUser();

  const draft = await seedDraftDocument(owner.user, owner.team.id, [], {
    createDocumentOptions: { title: 'Content Image Auth Test' },
  });

  const envelopeItem = draft.envelopeItems[0];

  const png = await createImageFile('auth-test.png', 64, 64);

  const dataContent = await createDataContentImage({
    file: {
      name: png.name,
      arrayBuffer: async () => await new Blob([png.buffer]).arrayBuffer(),
    },
  });

  await prisma.envelopeContent.create({
    data: {
      id: generateDatabaseId('envelope_content'),
      envelopeId: draft.id,
      envelopeItemId: envelopeItem.id,
      dataContentId: dataContent.id,
      contentMeta: ZEnvelopeContentMetaSchema.parse({
        type: EnvelopeContentType.IMAGE,
        page: 1,
        positionX: 10,
        positionY: 10,
        width: 20,
        height: 20,
      }),
    },
  });

  return { owner, draft, envelopeItem, dataContent };
};

test.describe('Content image endpoint authorization', () => {
  test('rejects an unauthenticated request', async ({ request }) => {
    const { draft, dataContent } = await seedOwnerWithImageContent();

    const res = await request.get(contentImageUrl(draft.id, dataContent.id));

    expect(res.status()).toBe(404);
  });

  test('rejects a request from a user outside the team', async ({ page }) => {
    const { draft, dataContent } = await seedOwnerWithImageContent();
    const { user: outsider } = await seedUser();

    await apiSignin({ page, email: outsider.email });

    const res = await page.request.get(contentImageUrl(draft.id, dataContent.id));

    expect(res.status()).toBe(404);
  });

  test('allows the owner with a normal session', async ({ page }) => {
    const { owner, draft, dataContent } = await seedOwnerWithImageContent();

    await apiSignin({ page, email: owner.user.email });

    const res = await page.request.get(contentImageUrl(draft.id, dataContent.id));

    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toBe('image/png');
  });
});
