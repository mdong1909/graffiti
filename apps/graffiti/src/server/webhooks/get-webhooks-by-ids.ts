import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { and, desc, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { webhooks } from "../../../db/schema/index";
import { buildWebhookTeamAccessCondition } from "./team-access";
import { isTeamWebhookCondition, WEBHOOK_PUBLIC_COLUMNS } from "./webhook";

export type GetWebhooksByIdsOptions = {
  ids: Array<string>;
  userId: number;
};

/**
 * The team webhooks among `ids` whose own team the user can manage, the same check `getWebhookById` makes with the
 * webhook's team as the team. Ids the user cannot see are left out, as if they did not exist.
 */
export const getWebhooksByIds = async ({ ids, userId }: GetWebhooksByIdsOptions) => {
  if (ids.length === 0) {
    return [];
  }

  return await db
    .select(WEBHOOK_PUBLIC_COLUMNS)
    .from(webhooks)
    .where(
      and(
        inArray(webhooks.id, ids),
        isTeamWebhookCondition(),
        buildWebhookTeamAccessCondition({
          teamId: webhooks.teamId,
          userId,
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP.MANAGE_TEAM,
        }),
      ),
    )
    .orderBy(desc(webhooks.createdAt));
};
