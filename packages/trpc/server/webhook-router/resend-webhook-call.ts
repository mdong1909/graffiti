import { and, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { webhookCalls, webhooks } from '@graffiti/db/schema';
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/teams';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { jobs } from '@graffiti/lib/jobs/client';
import { buildWebhookTeamAccessCondition } from '@graffiti/lib/server-only/webhooks/team-access';
import { ZWebhookDocumentEventSchema } from '@graffiti/lib/types/webhook-payload';

import { authenticatedProcedure } from '../trpc';
import { ZResendWebhookCallRequestSchema, ZResendWebhookCallResponseSchema } from './resend-webhook-call.types';

export const resendWebhookCallRoute = authenticatedProcedure
  .input(ZResendWebhookCallRequestSchema)
  .output(ZResendWebhookCallResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { teamId, user } = ctx;
    const { webhookId, webhookCallId } = input;

    ctx.logger.info({
      input: { webhookId, webhookCallId },
    });

    const [webhookCall] = await db
      .select({
        id: webhookCalls.id,
        requestBody: webhookCalls.requestBody,
      })
      .from(webhookCalls)
      .innerJoin(webhooks, eq(webhooks.id, webhookCalls.webhookId))
      .where(
        and(
          eq(webhookCalls.id, webhookCallId),
          eq(webhooks.id, webhookId),
          buildWebhookTeamAccessCondition({
            teamId,
            userId: user.id,
            roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP.MANAGE_TEAM,
          }),
        ),
      )
      .limit(1);

    if (!webhookCall) {
      throw new AppError(AppErrorCode.NOT_FOUND);
    }

    // Only document events can be sent again. Other events are stored with their credentials redacted.
    const event = ZWebhookDocumentEventSchema.safeParse(webhookCall.requestBody);

    if (!event.success) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: 'This webhook call cannot be resent',
      });
    }

    await jobs.triggerJob({
      name: 'internal.execute-webhook',
      payload: {
        webhookId,
        event: event.data,
      },
    });
  });
