import { createPersonalOrganisation } from '@graffiti/lib/server-only/organisation/create-organisation';
import { eq } from 'drizzle-orm';
import { customAlphabet } from 'nanoid';

import { db } from '../src/client';
import { OrganisationType } from '../src/enums';
import { organisationClaims, organisations, teamEmails, users } from '../src/schema';
import { insertSeedUser } from './insert-user';
import { setOrganisationType } from './organisations';
import { assertFound } from './utils';

type SeedUserOptions = {
  name?: string;
  email?: string;
  password?: string;
  verified?: boolean;
  setTeamEmailAsOwner?: boolean;
  teamEmail?: string;
  inheritMembers?: boolean;
  isAdmin?: boolean;
  isPersonalOrganisation?: boolean;
};

const nanoid = customAlphabet('1234567890abcdef', 10);

export const seedTestEmail = () => `${nanoid()}@test.documenso.com`;

export const seedUser = async ({
  name = nanoid(),
  email,
  password = 'password',
  verified = true,
  setTeamEmailAsOwner = false,
  teamEmail = '',
  inheritMembers = true,
  isAdmin = false,
  isPersonalOrganisation = false,
}: SeedUserOptions = {}) => {
  if (!email) {
    email = `${nanoid()}@test.documenso.com`;
  }

  const user = await insertSeedUser({
    name,
    email,
    password,
    isEmailVerified: verified,
    isAdmin,
  });

  await createPersonalOrganisation({
    userId: user.id,
    inheritMembers,
    type: isPersonalOrganisation ? OrganisationType.PERSONAL : OrganisationType.ORGANISATION,
  });

  const organisation = assertFound(
    await db.query.organisations.findFirst({
      where: eq(organisations.ownerUserId, user.id),
      with: {
        teams: true,
        organisationClaim: true,
      },
    }),
    'organisation',
  );

  await db
    .update(organisationClaims)
    .set({
      flags: {
        allowLegacyEnvelopes: true,
      },
    })
    .where(eq(organisationClaims.id, organisation.organisationClaim.id));

  if (setTeamEmailAsOwner) {
    await db.insert(teamEmails).values({
      name: '',
      teamId: organisation.teams[0].id,
      email: user.email,
    });
  }

  if (teamEmail) {
    await db.insert(teamEmails).values({
      name: '',
      teamId: organisation.teams[0].id,
      email: teamEmail,
    });
  }

  if (!isPersonalOrganisation) {
    await setOrganisationType({
      organisationId: organisation.id,
      type: OrganisationType.ORGANISATION,
    });
  }

  return {
    user,
    organisation,
    team: organisation.teams[0],
  };
};

export const unseedUser = async (userId: number) => {
  await db.delete(users).where(eq(users.id, userId));
};

export const unseedUserByEmail = async (email: string) => {
  await db.delete(users).where(eq(users.email, email));
};
