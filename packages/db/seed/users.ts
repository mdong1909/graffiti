import { hashSync } from '@graffiti/lib/server-only/auth/hash';
import { createPersonalOrganisation } from '@graffiti/lib/server-only/organisation/create-organisation';
import { and, eq } from 'drizzle-orm';
import { customAlphabet } from 'nanoid';

import { db } from '../src/client';
import { OrganisationType, Role } from '../src/enums';
import { organisationClaims, organisations, teamEmails, users, verificationTokens } from '../src/schema';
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

  const [user] = await db
    .insert(users)
    .values({
      name,
      email: email.toLowerCase(),
      password: hashSync(password),
      emailVerified: verified ? new Date() : undefined,
      roles: isAdmin ? [Role.USER, Role.ADMIN] : [Role.USER],
    })
    .returning();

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

export const extractUserVerificationToken = async (email: string) => {
  const rows = await db
    .select({ row: verificationTokens })
    .from(verificationTokens)
    .innerJoin(users, eq(users.id, verificationTokens.userId))
    .where(and(eq(verificationTokens.identifier, 'confirmation-email'), eq(users.email, email)))
    .limit(1);

  return assertFound(rows[0], 'verification token').row;
};
