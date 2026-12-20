import { db } from '@graffiti/db';
import { DocumentStatus, DocumentVisibility, EnvelopeType, TeamMemberRole } from '@graffiti/db/enums';
import { envelopes as envelopesTable, recipients, users } from '@graffiti/db/schema';
import { formatDocumentsPath, getHighestTeamRoleInGroup } from '@graffiti/lib/utils/teams';
import type { SQL } from 'drizzle-orm';
import { and, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import { match } from 'ts-pattern';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { mapSecondaryIdToDocumentId } from '../../utils/envelope';
import { getUserTeamGroups } from '../team/get-user-team-groups';

export type SearchDocumentsWithKeywordOptions = {
  query: string;
  userId: number;
  limit?: number;
};

export const searchDocumentsWithKeyword = async ({ query, userId, limit = 20 }: SearchDocumentsWithKeywordOptions) => {
  if (!query.trim()) {
    return [];
  }

  const [user, teamGroupsByTeamId] = await Promise.all([
    db.query.users.findFirst({
      where: eq(users.id, userId),
    }),
    getUserTeamGroups({ userId }),
  ]);

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'User not found',
    });
  }

  const teamIds = [...teamGroupsByTeamId.keys()];

  // Prisma's `contains` matches the term literally, so the LIKE wildcards are escaped.
  const likeTerm = `%${query.replaceAll(/[\\%_]/g, String.raw`\$&`)}%`;

  const hasRecipientWith = (condition: SQL | undefined) =>
    inArray(envelopesTable.id, db.select({ envelopeId: recipients.envelopeId }).from(recipients).where(condition));

  const matchesQuery = or(
    ilike(envelopesTable.title, likeTerm),
    ilike(envelopesTable.externalId, likeTerm),
    hasRecipientWith(ilike(recipients.email, likeTerm)),
  );

  const filters: Array<SQL | undefined> = [
    // Documents owned by the user matching title, externalId, or recipient email.
    and(eq(envelopesTable.userId, userId), isNull(envelopesTable.deletedAt), matchesQuery),
    // Documents where the user is a recipient (completed or pending).
    and(
      inArray(envelopesTable.status, [DocumentStatus.COMPLETED, DocumentStatus.PENDING]),
      hasRecipientWith(eq(recipients.email, user.email)),
      ilike(envelopesTable.title, likeTerm),
      isNull(envelopesTable.deletedAt),
    ),
  ];

  // Team documents the user has access to.
  if (teamIds.length > 0) {
    filters.push(and(inArray(envelopesTable.teamId, teamIds), isNull(envelopesTable.deletedAt), matchesQuery));
  }

  const envelopes = await db.query.envelopes.findMany({
    where: and(eq(envelopesTable.type, EnvelopeType.DOCUMENT), or(...filters)),
    columns: {
      id: true,
      userId: true,
      teamId: true,
      title: true,
      secondaryId: true,
      visibility: true,
    },
    with: {
      recipients: {
        columns: {
          email: true,
          token: true,
        },
      },
      team: {
        columns: {
          url: true,
        },
      },
    },
    orderBy: desc(envelopesTable.createdAt),
    // Over-fetch to compensate for post-query visibility filtering on team documents.
    limit: limit * 3,
  });

  const results = envelopes
    .filter((envelope) => {
      if (!envelope.teamId || envelope.userId === user.id) {
        return true;
      }

      const teamGroups = teamGroupsByTeamId.get(envelope.teamId) ?? [];
      const teamMemberRole = getHighestTeamRoleInGroup(teamGroups);

      if (!teamMemberRole) {
        return false;
      }

      return match([envelope.visibility, teamMemberRole])
        .with([DocumentVisibility.EVERYONE, TeamMemberRole.ADMIN], () => true)
        .with([DocumentVisibility.EVERYONE, TeamMemberRole.MANAGER], () => true)
        .with([DocumentVisibility.EVERYONE, TeamMemberRole.MEMBER], () => true)
        .with([DocumentVisibility.MANAGER_AND_ABOVE, TeamMemberRole.ADMIN], () => true)
        .with([DocumentVisibility.MANAGER_AND_ABOVE, TeamMemberRole.MANAGER], () => true)
        .with([DocumentVisibility.ADMIN, TeamMemberRole.ADMIN], () => true)
        .otherwise(() => false);
    })
    .slice(0, limit)
    .map((envelope) => {
      const legacyDocumentId = mapSecondaryIdToDocumentId(envelope.secondaryId);

      let path: string;

      if (envelope.userId === user.id || (envelope.teamId && teamGroupsByTeamId.has(envelope.teamId))) {
        path = `${formatDocumentsPath(envelope.team.url)}/${legacyDocumentId}`;
      } else {
        const signingToken = envelope.recipients.find((r) => r.email === user.email)?.token;
        path = `/sign/${signingToken}`;
      }

      return {
        title: envelope.title,
        path,
        value: [envelope.id, envelope.title, ...envelope.recipients.map((r) => r.email)].join(' '),
      };
    });

  return results;
};
