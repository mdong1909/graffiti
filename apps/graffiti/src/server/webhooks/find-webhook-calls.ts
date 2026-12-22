import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { WebhookCallStatus } from "@graffiti/shared/records/enums.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import type { TWebhookDocumentEventType } from "@graffiti/shared/types/webhook-event.ts";
import { and, desc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { webhookCalls, webhooks } from "../../../db/schema/index";
import { buildWebhookTeamAccessCondition } from "./team-access";

export type FindWebhookCallsOptions = {
  userId: number;
  webhookId: string;
  page?: number;
  perPage?: number;
  status?: WebhookCallStatus;
  events?: Array<TWebhookDocumentEventType>;
  query?: string;
};

/**
 * A page of a webhook's calls, newest first, for a user who can manage the webhook's team. Covers the external 2FA
 * endpoint too, whose calls are its delivery log.
 */
export const findWebhookCalls = async ({
  userId,
  webhookId,
  page = 1,
  perPage = 20,
  events,
  query = "",
  status,
}: FindWebhookCallsOptions) => {
  const [webhook] = await db
    .select({
      id: webhooks.id,
    })
    .from(webhooks)
    .where(
      and(
        eq(webhooks.id, webhookId),
        buildWebhookTeamAccessCondition({
          teamId: webhooks.teamId,
          userId,
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP.MANAGE_TEAM,
        }),
      ),
    )
    .limit(1);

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
