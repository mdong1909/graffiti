import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import {
  envelopes,
  organisationGroupMembers,
  organisationMembers,
  recipients,
  teamGroups,
  users,
} from '@graffiti/db/schema';
import { and, desc, eq, exists, ilike, ne, or } from 'drizzle-orm';

export type GetRecipientSuggestionsOptions = {
  userId: number;
  teamId: number;
  query: string;
};

export const getRecipientSuggestions = async ({ userId, teamId, query }: GetRecipientSuggestionsOptions) => {
  const trimmedQuery = query.trim();

  const recipientNameEmailFilter = trimmedQuery
    ? or(ilike(recipients.name, `%${trimmedQuery}%`), ilike(recipients.email, `%${trimmedQuery}%`))
    : undefined;

  const userNameEmailFilter = trimmedQuery
    ? or(ilike(users.name, `%${trimmedQuery}%`), ilike(users.email, `%${trimmedQuery}%`))
    : undefined;

  const latestPerEmail = db
    .selectDistinctOn([recipients.email], {
      name: recipients.name,
      email: recipients.email,
      createdAt: envelopes.createdAt,
    })
    .from(recipients)
    .innerJoin(envelopes, eq(envelopes.id, recipients.envelopeId))
    .where(
      and(
        eq(envelopes.type, EnvelopeType.DOCUMENT),
        eq(envelopes.teamId, teamId),
        exists(
          db
            .select({ id: teamGroups.id })
            .from(teamGroups)
            .innerJoin(organisationGroupMembers, eq(organisationGroupMembers.groupId, teamGroups.organisationGroupId))
            .innerJoin(organisationMembers, eq(organisationMembers.id, organisationGroupMembers.organisationMemberId))
            .where(and(eq(teamGroups.teamId, teamId), eq(organisationMembers.userId, userId))),
        ),
        recipientNameEmailFilter,
      ),
    )
    .orderBy(recipients.email, desc(envelopes.createdAt), desc(recipients.id))
    .as('latest_per_email');

  const recentRecipients = await db
    .select({
      name: latestPerEmail.name,
      email: latestPerEmail.email,
    })
    .from(latestPerEmail)
    .orderBy(desc(latestPerEmail.createdAt), latestPerEmail.email)
    .limit(5);

  if (teamId) {
    const teamMembers = await db
      .select({
        email: users.email,
        name: users.name,
      })
      .from(organisationMembers)
      .innerJoin(users, eq(users.id, organisationMembers.userId))
      .where(
        and(
          userNameEmailFilter,
          ne(users.id, userId),
          exists(
            db
              .select({ id: organisationGroupMembers.id })
              .from(organisationGroupMembers)
              .innerJoin(teamGroups, eq(teamGroups.organisationGroupId, organisationGroupMembers.groupId))
              .where(
                and(
                  eq(organisationGroupMembers.organisationMemberId, organisationMembers.id),
                  eq(teamGroups.teamId, teamId),
                ),
              ),
          ),
        ),
      )
      .limit(5);

    const uniqueTeamMember = teamMembers.find((member) => !recentRecipients.some((r) => r.email === member.email));

    if (uniqueTeamMember) {
      const teamMemberSuggestion = {
        email: uniqueTeamMember.email,
        name: uniqueTeamMember.name,
      };

      return [...recentRecipients.slice(0, 4), teamMemberSuggestion];
    }
  }

  return recentRecipients;
};
