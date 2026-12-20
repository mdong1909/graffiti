import { getOptionalSession } from '@graffiti/auth/server/lib/utils/get-session';
import { db } from '@graffiti/db';
import { envelopeContents } from '@graffiti/db/schema';
import type { DataContent } from '@graffiti/db/types';
import { DataContentType } from '@graffiti/lib/types/data-content-meta';
import { toArrayBufferBytes } from '@graffiti/lib/universal/bytes';
import { sha256 } from '@graffiti/lib/universal/crypto';
import { getFileServerSide } from '@graffiti/lib/universal/upload/get-file.server';
import { sValidator } from '@hono/standard-validator';
import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import type { Context } from 'hono';
import { z } from 'zod';

import { logger } from '@graffiti/lib/utils/logger';
import type { HonoEnv } from '../../../router';
import { checkEnvelopeFileAccess } from '../files.helpers';

const route = new Hono<HonoEnv>();

const ZGetDataContentImageRequestParamsSchema = z.object({
  envelopeId: z.string().min(1),
  dataContentId: z.string().min(1),
});

route.get(
  '/envelope/:envelopeId/dataContent/:dataContentId/image',
  sValidator('param', ZGetDataContentImageRequestParamsSchema),
  async (c) => {
    const { envelopeId, dataContentId } = c.req.valid('param');

    const session = await getOptionalSession(c);

    const userId = session.user?.id;

    if (!userId) {
      return c.json({ error: 'Not found' }, 404);
    }

    const envelopeContent = await db.query.envelopeContents.findFirst({
      where: and(eq(envelopeContents.envelopeId, envelopeId), eq(envelopeContents.dataContentId, dataContentId)),
      with: {
        dataContent: true,
        envelope: {
          columns: {
            teamId: true,
            type: true,
            templateType: true,
          },
        },
      },
    });

    if (!envelopeContent?.dataContent) {
      return c.json({ error: 'Not found' }, 404);
    }

    const { dataContent, envelope } = envelopeContent;

    const hasAccess = await checkEnvelopeFileAccess({
      userId,
      teamId: envelope.teamId,
      envelopeType: envelope.type,
      templateType: envelope.templateType,
    });

    if (!hasAccess) {
      return c.json({ error: 'Not found' }, 404);
    }

    return await handleDataContentImageRequest({
      c,
      dataContent,
      cacheStrategy: 'private',
    });
  },
);

type HandleDataContentImageRequestOptions = {
  c: Context<HonoEnv>;
  dataContent: DataContent;

  /**
   * Token access may be cached publicly by the CDN; session access must be private.
   */
  cacheStrategy: 'private' | 'public';
};

/**
 * Data contents are immutable, so the response is hard cached like envelope item
 * PDFs. The content type comes from the stored metadata and is never sniffed.
 */
export const handleDataContentImageRequest = async ({
  c,
  dataContent,
  cacheStrategy,
}: HandleDataContentImageRequestOptions) => {
  if (dataContent.metadata.type !== DataContentType.IMAGE) {
    return c.json({ error: 'Not found' }, 404);
  }

  const etag = Buffer.from(sha256(dataContent.data)).toString('hex');

  if (c.req.header('If-None-Match') === etag) {
    return c.body(null, 304);
  }

  const file = await getFileServerSide({
    type: dataContent.type,
    data: dataContent.data,
  }).catch((error: unknown) => {
    logger.error(error);

    return null;
  });

  if (!file) {
    return c.json({ error: 'Not found' }, 404);
  }

  // Note: Only set these headers on success.
  c.header('Content-Type', dataContent.metadata.mimeType);
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('ETag', etag);
  c.header('Cache-Control', `${cacheStrategy}, max-age=31536000, immutable`);

  return c.body(toArrayBufferBytes(file));
};

export default route;
