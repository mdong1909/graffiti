import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq, exists, ilike, ne, or } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, recipients, teamMembers, users } from "../../../../db/schema/index";
import { isActiveMember } from "../../../server/team/active-member";

export type GetRecipientSuggestionsOptions = {
  userId: number;
  teamId: number;
  query: string;
};

export const getRecipientSuggestions = async ({
  userId,
  teamId,
  query,
}: GetRecipientSuggestionsOptions) => {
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
            .select({ id: teamMembers.id })
            .from(teamMembers)
            .where(
              and(
                eq(teamMembers.teamId, teamId),
                eq(teamMembers.userId, userId),
                isActiveMember(teamMembers),
              ),
            ),
        ),
        recipientNameEmailFilter,
      ),
    )
    .orderBy(recipients.email, desc(envelopes.createdAt), desc(recipients.id))
    .as("latest_per_email");

  const recentRecipients = await db
    .select({
      name: latestPerEmail.name,
      email: latestPerEmail.email,
    })
    .from(latestPerEmail)
    .orderBy(desc(latestPerEmail.createdAt), latestPerEmail.email)
    .limit(5);

  if (teamId) {
    const otherTeamMembers = await db
      .select({
        email: users.email,
        name: users.name,
      })
      .from(teamMembers)
      .innerJoin(users, eq(users.id, teamMembers.userId))
      .where(
        and(
          eq(teamMembers.teamId, teamId),
          isActiveMember(teamMembers),
          userNameEmailFilter,
          ne(users.id, userId),
        ),
      )
      .limit(5);

    const uniqueTeamMember = otherTeamMembers.find(
      (member) => !recentRecipients.some((r) => r.email === member.email),
    );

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
