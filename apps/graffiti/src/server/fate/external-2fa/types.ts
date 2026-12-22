import { External2FA } from "@graffiti/lib/server-only/external-2fa/external-2fa";
import { assertTeamManager } from "@graffiti/lib/server-only/team/assert-team-manager";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import type { FateContext } from "../context";
import { requireViewer } from "../context";
import { fateType } from "../define";
import { nullWhenNotFound } from "../errors";

/**
 * The webhook a team's external 2FA codes are delivered to. The id is the team's id: a team has at most one.
 * Its signing secret is only in the answer to creating it.
 */
export type External2faEndpointRecord = {
  id: number;
  webhookId: string;
  webhookUrl: string;
  /**
   * ISO time.
   */
  createdAt: string;
};

export const external2faEndpointDataView = dataView<External2faEndpointRecord>(
  "External2faEndpoint",
)({
  id: true,
  webhookId: true,
  webhookUrl: true,
  createdAt: true,
});

export type External2faEndpoint = Entity<typeof external2faEndpointDataView, "External2faEndpoint">;

/**
 * Only the team's managers may see its endpoint, as `assertTeamManager` decides.
 */
export const external2faEndpointType = fateType<External2faEndpointRecord>({
  view: external2faEndpointDataView,
  byIds: async ({ ctx, ids }) => {
    const endpoints = await Promise.all(
      ids.map(async (id) => await findExternal2faEndpoint(ctx, Number(id))),
    );

    return endpoints.filter((endpoint) => endpoint !== null);
  },
  root: {
    name: "external2faEndpoint",
    id: (_ctx, args) => (typeof args?.teamId === "number" ? String(args.teamId) : null),
  },
});

export const findExternal2faEndpoint = async (
  ctx: FateContext | undefined,
  teamId: number,
): Promise<External2faEndpointRecord | null> => {
  const isManager = await assertTeamManager({
    teamId,
    userId: requireViewer(ctx).id,
  })
    .then(() => true)
    .catch(nullWhenNotFound);

  if (!isManager) {
    return null;
  }

  const webhook = await External2FA.findWebhook({
    teamId,
    includeDisabled: true,
  });

  return webhook && toExternal2faEndpointRecord(teamId, webhook);
};

export const toExternal2faEndpointRecord = (
  teamId: number,
  webhook: {
    id: string;
    webhookUrl: string;
    createdAt: Date;
  },
): External2faEndpointRecord => ({
  id: teamId,
  webhookId: webhook.id,
  webhookUrl: webhook.webhookUrl,
  createdAt: webhook.createdAt.toISOString(),
});

export default [external2faEndpointType];
