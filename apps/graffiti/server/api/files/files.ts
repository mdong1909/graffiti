import { getOptionalSession } from '@graffiti/auth/server/lib/utils/get-session';
import { db } from '@graffiti/db';
import { envelopeItems, envelopes, recipients } from '@graffiti/db/schema';
import { AppError } from '@graffiti/lib/errors/app-error';
import { sValidator } from '@hono/standard-validator';
import { and, eq, exists } from 'drizzle-orm';
import { Hono } from 'hono';

import type { HonoEnv } from '../../router';
import { checkEnvelopeFileAccess, handleEnvelopeItemFileRequest } from './files.helpers';
import {
  ZGetEnvelopeItemFileDownloadRequestParamsSchema,
  ZGetEnvelopeItemFileRequestParamsSchema,
  ZGetEnvelopeItemFileTokenDownloadRequestParamsSchema,
  ZGetEnvelopeItemFileTokenRequestParamsSchema,
} from './files.types';
import getDataContentImageRoute from './routes/get-data-content-image';
import getDataContentImageByTokenRoute from './routes/get-data-content-image-by-token';
import getEnvelopeItemPdfRoute from './routes/get-envelope-item-pdf';
import getEnvelopeItemPdfByTokenRoute from './routes/get-envelope-item-pdf-by-token';

export const filesRoute = new Hono<HonoEnv>()
  .get(
    '/envelope/:envelopeId/envelopeItem/:envelopeItemId',
    sValidator('param', ZGetEnvelopeItemFileRequestParamsSchema),
    async (c) => {
      const { envelopeId, envelopeItemId } = c.req.valid('param');

      const session = await getOptionalSession(c);

      const userId = session.user?.id;

      if (!userId) {
        return c.json({ error: 'Unauthorized' }, 401);
      }

      const envelope = await db.query.envelopes.findFirst({
        where: eq(envelopes.id, envelopeId),
        with: {
          envelopeItems: {
            where: eq(envelopeItems.id, envelopeItemId),
            with: {
              documentData: true,
            },
          },
        },
      });

      if (!envelope) {
        return c.json({ error: 'Envelope not found' }, 404);
      }

      const [envelopeItem] = envelope.envelopeItems;

      if (!envelopeItem) {
        return c.json({ error: 'Envelope item not found' }, 404);
      }

      const hasAccess = await checkEnvelopeFileAccess({
        userId,
        teamId: envelope.teamId,
        envelopeType: envelope.type,
        templateType: envelope.templateType,
      });

      if (!hasAccess) {
        return c.json({ error: 'User does not have access to the team that this envelope is associated with' }, 403);
      }

      if (!envelopeItem.documentData) {
        return c.json({ error: 'Document data not found' }, 404);
      }

      return await handleEnvelopeItemFileRequest({
        title: envelopeItem.title,
        status: envelope.status,
        documentData: envelopeItem.documentData,
        version: 'signed',
        isDownload: false,
        context: c,
      });
    },
  )
  .get(
    '/envelope/:envelopeId/envelopeItem/:envelopeItemId/download/:version?',
    sValidator('param', ZGetEnvelopeItemFileDownloadRequestParamsSchema),
    async (c) => {
      const logger = c.get('logger');

      try {
        const { envelopeId, envelopeItemId, version } = c.req.valid('param');

        const session = await getOptionalSession(c);

        if (!session.user) {
          return c.json({ error: 'Unauthorized' }, 401);
        }

        const envelope = await db.query.envelopes.findFirst({
          where: eq(envelopes.id, envelopeId),
          with: {
            envelopeItems: {
              where: eq(envelopeItems.id, envelopeItemId),
              with: {
                documentData: true,
              },
            },
            recipients: {
              columns: {
                role: true,
                signingStatus: true,
              },
            },
          },
        });

        if (!envelope) {
          return c.json({ error: 'Envelope not found' }, 404);
        }

        const [envelopeItem] = envelope.envelopeItems;

        if (!envelopeItem) {
          return c.json({ error: 'Envelope item not found' }, 404);
        }

        const hasDownloadAccess = await checkEnvelopeFileAccess({
          userId: session.user.id,
          teamId: envelope.teamId,
          envelopeType: envelope.type,
          templateType: envelope.templateType,
        });

        if (!hasDownloadAccess) {
          return c.json(
            {
              error: 'User does not have access to the team that this envelope is associated with',
            },
            403,
          );
        }

        if (!envelopeItem.documentData) {
          return c.json({ error: 'Document data not found' }, 404);
        }

        const baseOptions = {
          title: envelopeItem.title,
          documentData: envelopeItem.documentData,
          isDownload: true,
          context: c,
        } as const;

        if (version === 'pending') {
          return await handleEnvelopeItemFileRequest({
            ...baseOptions,
            version,
            envelopeItemId: envelopeItem.id,
            envelope,
          });
        }

        return await handleEnvelopeItemFileRequest({
          ...baseOptions,
          version,
          status: envelope.status,
        });
      } catch (error) {
        logger.error(error);

        if (error instanceof AppError) {
          const { status, body } = AppError.toRestAPIError(error);

          return c.json({ error: body.message, code: error.code }, status);
        }

        return c.json({ error: 'Internal server error' }, 500);
      }
    },
  )
  .get(
    '/token/:token/envelopeItem/:envelopeItemId',
    sValidator('param', ZGetEnvelopeItemFileTokenRequestParamsSchema),
    async (c) => {
      const { token, envelopeItemId } = c.req.valid('param');

      const envelopeItem = await db.query.envelopeItems.findFirst({
        where: (items) =>
          and(
            eq(items.id, envelopeItemId),
            exists(
              db
                .select({ id: envelopes.id })
                .from(envelopes)
                .where(
                  and(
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
          envelope: true,
          documentData: true,
        },
      });

      if (!envelopeItem) {
        return c.json({ error: 'Envelope item not found' }, 404);
      }

      if (!envelopeItem.documentData) {
        return c.json({ error: 'Document data not found' }, 404);
      }

      return await handleEnvelopeItemFileRequest({
        title: envelopeItem.title,
        status: envelopeItem.envelope.status,
        documentData: envelopeItem.documentData,
        version: 'signed',
        isDownload: false,
        context: c,
      });
    },
  )
  .get(
    '/token/:token/envelopeItem/:envelopeItemId/download/:version?',
    sValidator('param', ZGetEnvelopeItemFileTokenDownloadRequestParamsSchema),
    async (c) => {
      const { token, envelopeItemId, version } = c.req.valid('param');

      const envelopeItem = await db.query.envelopeItems.findFirst({
        where: (items) =>
          and(
            eq(items.id, envelopeItemId),
            exists(
              db
                .select({ id: envelopes.id })
                .from(envelopes)
                .where(
                  and(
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
          envelope: true,
          documentData: true,
        },
      });

      if (!envelopeItem) {
        return c.json({ error: 'Envelope item not found' }, 404);
      }

      if (!envelopeItem.documentData) {
        return c.json({ error: 'Document data not found' }, 404);
      }

      return await handleEnvelopeItemFileRequest({
        title: envelopeItem.title,
        status: envelopeItem.envelope.status,
        documentData: envelopeItem.documentData,
        version,
        isDownload: true,
        context: c,
      });
    },
  );

// PDF routes for both tokens and auth based
// Is different to the other file endpoints since it uses documentDataId for hard caching.
filesRoute.route('/', getEnvelopeItemPdfRoute);
filesRoute.route('/', getEnvelopeItemPdfByTokenRoute);

// Content image routes for both tokens and auth based, hard cached by dataContentId.
filesRoute.route('/', getDataContentImageRoute);
filesRoute.route('/', getDataContentImageByTokenRoute);
