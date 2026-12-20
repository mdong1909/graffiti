import { db } from '@graffiti/db';
import { envelopes, recipients } from '@graffiti/db/schema';
import { sValidator } from '@hono/standard-validator';
import { and, eq, exists } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import type { HonoEnv } from '../../../router';
import { handleEnvelopeItemPdfRequest } from './get-envelope-item-pdf';

const route = new Hono<HonoEnv>();

const ZGetEnvelopeItemByTokenParamsSchema = z.object({
  token: z.string().min(1),
  envelopeId: z.string().min(1),
  envelopeItemId: z.string().min(1),
  documentDataId: z.string().min(1),
  version: z.enum(['initial', 'current']),
});

/**
 * Returns a PDF file for an envelope item using a token.
 */
route.get(
  '/token/:token/envelope/:envelopeId/envelopeItem/:envelopeItemId/dataId/:documentDataId/:version/item.pdf',
  sValidator('param', ZGetEnvelopeItemByTokenParamsSchema),
  async (c) => {
    const { token, envelopeId, envelopeItemId, documentDataId, version } = c.req.valid('param');

    if (!token) {
      return c.json({ error: 'Not found' }, 404);
    }

    const envelopeItem = await db.query.envelopeItems.findFirst({
      where: (items) =>
        and(
          eq(items.id, envelopeItemId),
          eq(items.documentDataId, documentDataId),
          exists(
            db
              .select({ id: envelopes.id })
              .from(envelopes)
              .where(
                and(
                  eq(envelopes.id, envelopeId),
                  eq(envelopes.id, items.envelopeId),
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
        documentData: true,
      },
    });

    if (!envelopeItem) {
      return c.json({ error: 'Not found' }, 404);
    }

    return await handleEnvelopeItemPdfRequest({
      c,
      envelopeItem,
      version,
      cacheStrategy: 'private',
    });
  },
);

export default route;
