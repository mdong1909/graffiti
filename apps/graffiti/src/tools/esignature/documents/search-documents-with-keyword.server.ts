import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  DocumentStatus,
  DocumentVisibility,
  EnvelopeType,
  TeamMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { formatDocumentsPath } from "@graffiti/shared/utils/teams.ts";
import type { SQL } from "drizzle-orm";
import { and, desc, eq, ilike, inArray, isNull, or } from "drizzle-orm";
import { match } from "ts-pattern";

import { db } from "../../../../db/client";
import {
  envelopes as envelopesTable,
  recipients,
  teamMembers,
  users,
} from "../../../../db/schema/index";
import { isActiveMember } from "../../../server/team/active-member";

export type SearchDocumentsWithKeywordOptions = {
  query: string;
  userId: number;
  limit?: number;
};

const hasRecipientWith = (condition: SQL | undefined) =>
  inArray(
    envelopesTable.id,
    db.select({ envelopeId: recipients.envelopeId }).from(recipients).where(condition),
  );

export const searchDocumentsWithKeyword = async ({
  query,
  userId,
  limit = 20,
}: SearchDocumentsWithKeywordOptions) => {
  if (!query.trim()) {
    return [];
  }

  const [user, memberships] = await Promise.all([
    db.query.users.findFirst({
      where: eq(users.id, userId),
    }),
    db.query.teamMembers.findMany({
      where: and(eq(teamMembers.userId, userId), isActiveMember(teamMembers)),
      columns: {
        teamId: true,
        role: true,
      },
    }),
  ]);

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
    });
  }

  const teamRoleByTeamId = new Map(
    memberships.map((membership) => [membership.teamId, membership.role]),
  );
  const teamIds = [...teamRoleByTeamId.keys()];

  // The term is matched literally, so the LIKE wildcards are escaped.
  const likeTerm = `%${query.replaceAll(/[\\%_]/g, String.raw`\$&`)}%`;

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
    filters.push(
      and(inArray(envelopesTable.teamId, teamIds), isNull(envelopesTable.deletedAt), matchesQuery),
    );
  }

  const envelopes = await db.query.envelopes.findMany({
    where: and(eq(envelopesTable.type, EnvelopeType.DOCUMENT), or(...filters)),
    columns: {
      id: true,
      userId: true,
      teamId: true,
      title: true,
      visibility: true,
      status: true,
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

  const canViewInTeam = (envelope: (typeof envelopes)[number]) => {
    if (envelope.userId === user.id) {
      return true;
    }

    const teamMemberRole = teamRoleByTeamId.get(envelope.teamId);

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
  };

  // A recipient outside the team, or one whose role cannot see the document, reaches it through their own
  // signing link instead of the team's documents page.
  const getSigningToken = (envelope: (typeof envelopes)[number]) => {
    if (
      envelope.status !== DocumentStatus.PENDING &&
      envelope.status !== DocumentStatus.COMPLETED
    ) {
      return undefined;
    }

    return envelope.recipients.find((recipient) => recipient.email === user.email)?.token;
  };

  const results = envelopes
    .flatMap((envelope) => {
      if (canViewInTeam(envelope)) {
        return [
          {
            envelope,
            path: `${formatDocumentsPath(envelope.team.url)}/${envelope.id}`,
          },
        ];
      }

      const signingToken = getSigningToken(envelope);

      if (!signingToken) {
        return [];
      }

      return [
        {
          envelope,
          path: `/sign/${signingToken}`,
        },
      ];
    })
    .slice(0, limit)
    .map(({ envelope, path }) => ({
      title: envelope.title,
      path,
      value: [envelope.id, envelope.title, ...envelope.recipients.map((r) => r.email)].join(" "),
    }));

  return results;
};
