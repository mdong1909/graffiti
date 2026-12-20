import { hashSync } from '@graffiti/lib/server-only/auth/hash';
import { addUserToOrganisation } from '@graffiti/lib/server-only/organisation/accept-organisation-invitation';
import { and, eq } from 'drizzle-orm';

import { db } from '../src/client';
import { OrganisationGroupType } from '../src/enums';
import { organisationGroups, organisations, users } from '../src/schema';
import type { OrganisationMemberRole, OrganisationType, User } from '../src/types';
import { seedTestEmail } from './users';

export const seedOrganisationMembers = async ({
  members,
  organisationId,
}: {
  members: Array<{
    email?: string;
    name?: string;
    organisationRole: OrganisationMemberRole;
  }>;
  organisationId: string;
}) => {
  const createdMembers: Array<User> = [];

  const organisationGroupRows = await db.query.organisationGroups.findMany({
    where: and(
      eq(organisationGroups.organisationId, organisationId),
      eq(organisationGroups.type, OrganisationGroupType.INTERNAL_ORGANISATION),
    ),
  });

  for (const member of members) {
    const email = member.email ?? seedTestEmail();

    let newUser = await db.query.users.findFirst({
      where: eq(users.email, email.toLowerCase()),
    });

    if (!newUser) {
      const [created] = await db
        .insert(users)
        .values({
          name: member.name ?? 'Test user',
          email: email.toLowerCase(),
          password: hashSync('password'),
          emailVerified: new Date(),
        })
        .returning();

      newUser = created;
    }

    createdMembers.push(newUser);

    await addUserToOrganisation({
      userId: newUser.id,
      organisationId,
      organisationGroups: organisationGroupRows,
      organisationMemberRole: member.organisationRole,
      bypassEmail: true,
    });
  }

  return createdMembers;
};

export const setOrganisationType = async ({
  organisationId,
  type,
}: {
  organisationId: string;
  type: OrganisationType;
}) => {
  await db
    .update(organisations)
    .set({
      type,
    })
    .where(eq(organisations.id, organisationId));
};
