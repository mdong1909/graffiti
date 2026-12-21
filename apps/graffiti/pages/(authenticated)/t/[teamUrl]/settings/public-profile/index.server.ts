import { getTeamPublicProfile } from '@graffiti/lib/server-only/team/get-team-public-profile';
import { defineHandler, defineHead } from 'void';
import type { InferProps } from 'void';

import { requireTeamSettingsAccess } from '../../../../../../src/server/team-settings-access';

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const { session, team } = await requireTeamSettingsAccess(c);

  const { profile } = await getTeamPublicProfile({
    userId: session.user.id,
    teamId: team.id,
  });

  return { profile };
});

export const head = defineHead(() => ({
  title: 'Public Profile',
}));
