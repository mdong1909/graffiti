import { eq } from 'drizzle-orm';
import { customAlphabet } from 'nanoid';

import { db } from '../src/client';
import { TeamType } from '../src/enums';
import { teamEmails, teams, users } from '../src/schema';
import { insertSeedTeam } from './insert-team';
import { insertSeedUser } from './insert-user';
import { assertFound } from './utils';

type SeedUserOptions = {
  name?: string;
  email?: string;
  password?: string;
  verified?: boolean;
  setTeamEmailAsOwner?: boolean;
  teamEmail?: string;
  isAdmin?: boolean;
  /**
   * Seeds the team as the `PERSONAL` team a signup gets. Off by default so the user sees the full
   * team layout, as with any account that has more than its personal team.
   */
  isPersonalTeam?: boolean;
};

const nanoid = customAlphabet('1234567890abcdef', 10);

export const seedTestEmail = () => `${nanoid()}@test.graffiti.test`;

export const seedUser = async ({
  name = nanoid(),
  email,
  password = 'password',
  verified = true,
  setTeamEmailAsOwner = false,
  teamEmail = '',
  isAdmin = false,
  isPersonalTeam = false,
}: SeedUserOptions = {}) => {
  if (!email) {
    email = `${nanoid()}@test.graffiti.test`;
  }

  const user = await insertSeedUser({
    name,
    email,
    password,
    isEmailVerified: verified,
    isAdmin,
  });

  const insertedTeam = await insertSeedTeam({
    ownerUserId: user.id,
    type: isPersonalTeam ? TeamType.PERSONAL : TeamType.TEAM,
  });

  if (setTeamEmailAsOwner) {
    await db.insert(teamEmails).values({
      name: '',
      teamId: insertedTeam.id,
      email: user.email,
    });
  }

  if (teamEmail) {
    await db.insert(teamEmails).values({
      name: '',
      teamId: insertedTeam.id,
      email: teamEmail,
    });
  }

  const team = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, insertedTeam.id),
      with: {
        teamClaim: true,
        teamGlobalSettings: true,
      },
    }),
    'team',
  );

  return {
    user,
    team,
  };
};

export const unseedUser = async (userId: number) => {
  await db.delete(users).where(eq(users.id, userId));
};

export const unseedUserByEmail = async (email: string) => {
  await db.delete(users).where(eq(users.email, email));
};
