import { db } from '@graffiti/db';
import { envelopeContents, envelopes, recipients } from '@graffiti/db/schema';
import { sValidator } from '@hono/standard-validator';
import { and, eq, exists } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import type { HonoEnv } from '../../../router';
import { handleDataContentImageRequest } from './get-data-content-image';

const route = new Hono<HonoEnv>();

const ZGetDataContentImageByTokenParamsSchema = z.object({
  token: z.string().min(1),
  envelopeId: z.string().min(1),
  dataContentId: z.string().min(1),
});

route.get(
  '/token/:token/envelope/:envelopeId/dataContent/:dataContentId/image',
  sValidator('param', ZGetDataContentImageByTokenParamsSchema),
  async (c) => {
    const { token, envelopeId, dataContentId } = c.req.valid('param');

    if (!token) {
      return c.json({ error: 'Not found' }, 404);
    }

    // The token must grant access to the envelope the data content is attached to.
    const envelopeContent = await db.query.envelopeContents.findFirst({
      where: and(
        eq(envelopeContents.envelopeId, envelopeId),
        eq(envelopeContents.dataContentId, dataContentId),
        exists(
          db
            .select({ id: envelopes.id })
            .from(envelopes)
            .where(
              and(
                eq(envelopes.id, envelopeId),
                token.startsWith('qr_')
                  ? eq(envelopes.qrToken, token)
                  : exists(
                      db
                        .select({ id: recipients.id })
                        .from(recipients)
                        .where(and(eq(recipients.envelopeId, envelopes.id), eq(recipients.token, token))),
                    ),
              ),
            ),
        ),
      ),
      with: {
        dataContent: true,
      },
    });

    if (!envelopeContent?.dataContent) {
      return c.json({ error: 'Not found' }, 404);
    }

    return await handleDataContentImageRequest({
      c,
      dataContent: envelopeContent.dataContent,
      cacheStrategy: 'private',
    });
  },
);

export default route;
