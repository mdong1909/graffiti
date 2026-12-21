import { db } from '@graffiti/db';
import { defineHandler, defineHead } from 'void';
import type { InferProps } from 'void';

import { requireTeamSettingsAccess } from '../../../../../../src/server/team-settings-access';

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const { team } = await requireTeamSettingsAccess(c);

  const teamWithEmail = await db.query.teams.findFirst({
    where: (teams, { eq }) => eq(teams.id, team.id),
    with: {
      teamEmail: {
        columns: {
          email: true,
          name: true,
        },
      },
      emailVerification: {
        columns: {
          email: true,
          name: true,
          expiresAt: true,
        },
      },
    },
  });

  if (!teamWithEmail) {
    return c.redirect('/');
  }

  return {
    teamEmail: teamWithEmail.teamEmail
      ? {
          email: teamWithEmail.teamEmail.email,
          name: teamWithEmail.teamEmail.name,
        }
      : null,
    emailVerification: teamWithEmail.emailVerification
      ? {
          email: teamWithEmail.emailVerification.email,
          name: teamWithEmail.emailVerification.name,
          expiresAt: teamWithEmail.emailVerification.expiresAt,
        }
      : null,
  };
});

export const head = defineHead(() => ({
  title: 'General Settings',
}));
