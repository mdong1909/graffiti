import { and, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { webhookCalls, webhooks } from '@graffiti/db/schema';
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/teams';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { jobs } from '@graffiti/lib/jobs/client';
import { buildWebhookTeamAccessCondition } from '@graffiti/lib/server-only/webhooks/team-access';
import { ZWebhookPayloadSchema } from '@graffiti/lib/types/webhook-payload';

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
        event: webhookCalls.event,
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

    // Version 2 calls are stored with their credentials redacted, so they cannot be sent again.
    if (!webhookCall.event) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: 'Version 2 webhook calls cannot be resent',
      });
    }

    // `requestBody` stores the full delivery envelope; unwrap to the inner
    // document so the handler doesn't wrap it a second time.
    const { payload: data } = ZWebhookPayloadSchema.parse(webhookCall.requestBody);

    await jobs.triggerJob({
      name: 'internal.execute-webhook',
      payload: {
        event: webhookCall.event,
        webhookId,
        data,
      },
    });
  });
