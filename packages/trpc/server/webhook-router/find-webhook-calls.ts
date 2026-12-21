import { and, desc, eq, inArray } from 'drizzle-orm';

import { db } from '@graffiti/db';
import type { WebhookCallStatus } from '@graffiti/db/enums';
import { webhookCalls } from '@graffiti/db/schema';
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/teams';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { buildWebhookTeamAccessCondition } from '@graffiti/lib/server-only/webhooks/team-access';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';
import type { TWebhookDocumentEventType } from '@graffiti/lib/types/webhook-event';

import { authenticatedProcedure } from '../trpc';
import { ZFindWebhookCallsRequestSchema, ZFindWebhookCallsResponseSchema } from './find-webhook-calls.types';

export const findWebhookCallsRoute = authenticatedProcedure
  .input(ZFindWebhookCallsRequestSchema)
  .output(ZFindWebhookCallsResponseSchema)
  .query(async ({ input, ctx }) => {
    const { webhookId, page, perPage, status, query, events } = input;

    ctx.logger.info({
      input: { webhookId, status },
    });

    return await findWebhookCalls({
      userId: ctx.user.id,
      teamId: ctx.teamId,
      webhookId,
      page,
      perPage,
      status,
      query,
      events,
    });
  });

type FindWebhookCallsOptions = {
  userId: number;
  teamId: number;
  webhookId: string;
  page?: number;
  perPage?: number;
  status?: WebhookCallStatus;
  events?: Array<TWebhookDocumentEventType>;
  query?: string;
};

const findWebhookCalls = async ({
  userId,
  teamId,
  webhookId,
  page = 1,
  perPage = 20,
  events,
  query = '',
  status,
}: FindWebhookCallsOptions) => {
  const webhook = await db.query.webhooks.findFirst({
    where: (webhookRow) =>
      and(
        eq(webhookRow.id, webhookId),
        buildWebhookTeamAccessCondition(
          {
            teamId,
            userId,
            roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP.MANAGE_TEAM,
          },
          webhookRow.teamId,
        ),
      ),
  });

  if (!webhook) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const where = and(
    eq(webhookCalls.webhookId, webhook.id),
    status ? eq(webhookCalls.status, status) : undefined,
    query ? eq(webhookCalls.id, query) : undefined,
    events && events.length > 0 ? inArray(webhookCalls.eventType, events) : undefined,
  );

  const [data, count] = await Promise.all([
    db.query.webhookCalls.findMany({
      where,
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: desc(webhookCalls.createdAt),
    }),
    db.$count(webhookCalls, where),
  ]);

  return {
    data,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof data>;
};
