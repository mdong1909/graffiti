import type { TeamMemberRole } from '@graffiti/db/enums';
import { getTeamById, getTeamByUrl } from '@graffiti/lib/server-only/team/get-team';
import { getWebhooksByTeamId } from '@graffiti/lib/server-only/webhooks/get-webhooks-by-team-id';
import { dataView, hasNestedSelection, list, reference } from '@nkzw/fate/server';
import type { Entity } from '@nkzw/fate/server';

import { requireViewer } from '../context';
import { fateType } from '../define';
import { nullWhenNotFound } from '../errors';
import { organisationDataView } from '../organisation/types';
import type { Organisation } from '../organisation/types';
import { toWebhookRecord, webhookDataView } from '../webhook/types';
import type { Webhook, WebhookRecord } from '../webhook/types';

export type TeamRecord = {
  id: number;
  name: string;
  url: string;
  organisationId: string;
  /**
   * The viewer's highest role in it.
   */
  currentTeamRole: TeamMemberRole;
  /**
   * Its webhooks, newest first, without the external 2FA endpoint. Empty for a member who cannot manage the team.
   */
  webhooks: Array<WebhookRecord>;
};

export const teamDataView = dataView<TeamRecord>('Team')({
  id: true,
  name: true,
  url: true,
  currentTeamRole: true,
  organisation: reference(organisationDataView, { from: 'organisationId' }),
  webhooks: list(webhookDataView),
});

export type Team = Entity<
  typeof teamDataView,
  'Team',
  {
    organisation: Organisation | null;
    webhooks: Array<Webhook>;
  }
>;

/**
 * Teams the viewer belongs to. Any other id loads nothing, the same as a team that does not exist.
 */
export const teamType = fateType<TeamRecord>({
  view: teamDataView,
  byIds: async ({ ctx, ids, plan }) => {
    const viewer = requireViewer(ctx);
    const withWebhooks = hasNestedSelection(plan.selectedPaths, 'webhooks');

    const teams = await Promise.all(
      ids.map(async (id) => {
        const team = await getTeamById({
          userId: viewer.id,
          teamId: Number(id),
        }).catch(nullWhenNotFound);

        if (!team) {
          return null;
        }

        const webhooks = withWebhooks
          ? ((await getWebhooksByTeamId(team.id, viewer.id).catch(nullWhenNotFound)) ?? [])
          : [];

        return {
          id: team.id,
          name: team.name,
          url: team.url,
          organisationId: team.organisationId,
          currentTeamRole: team.currentTeamRole,
          webhooks: webhooks.map(toWebhookRecord),
        };
      }),
    );

    return teams.filter((team) => team !== null);
  },
  root: {
    name: 'team',
    id: async (ctx, args) => {
      if (typeof args?.url !== 'string') {
        return null;
      }

      const team = await getTeamByUrl({
        userId: requireViewer(ctx).id,
        teamUrl: args.url,
      }).catch(nullWhenNotFound);

      return team ? String(team.id) : null;
    },
  },
});

export default [teamType];
