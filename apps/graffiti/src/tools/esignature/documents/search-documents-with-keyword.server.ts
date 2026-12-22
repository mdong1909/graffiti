import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { SQL } from "drizzle-orm";
import { and, desc, eq, ilike, inArray, isNull, or } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes as envelopesTable, recipients, users } from "../../../../db/schema/index";
import { getActiveMembership } from "../../../server/team/get-active-team";
import { formatDocumentPath } from "../paths";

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

  const [user, membership] = await Promise.all([
    db.query.users.findFirst({
      where: eq(users.id, userId),
    }),
    getActiveMembership(userId),
  ]);

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
    });
  }

  const teamId =
    membership && hasPermission(membership.role, "esignature.view") ? membership.teamId : null;

  // The term is matched literally, so the LIKE wildcards are escaped.
  const likeTerm = `%${query.replaceAll(/[\\%_]/g, String.raw`\$&`)}%`;

  const matchesQuery = or(
    ilike(envelopesTable.title, likeTerm),
    ilike(envelopesTable.externalId, likeTerm),
    hasRecipientWith(ilike(recipients.email, likeTerm)),
  );

  const filters: Array<SQL | undefined> = [
    // Documents where the user is a recipient (completed or pending).
    and(
      inArray(envelopesTable.status, [DocumentStatus.COMPLETED, DocumentStatus.PENDING]),
      hasRecipientWith(eq(recipients.email, user.email)),
      ilike(envelopesTable.title, likeTerm),
      isNull(envelopesTable.deletedAt),
    ),
  ];

  // Team documents the user has access to.
  if (teamId !== null) {
    filters.push(
      and(eq(envelopesTable.teamId, teamId), isNull(envelopesTable.deletedAt), matchesQuery),
    );
  }

  const envelopes = await db.query.envelopes.findMany({
    where: and(eq(envelopesTable.type, EnvelopeType.DOCUMENT), or(...filters)),
    columns: {
      id: true,
      userId: true,
      teamId: true,
      title: true,
      status: true,
    },
    with: {
      recipients: {
        columns: {
          email: true,
          token: true,
        },
      },
    },
    orderBy: desc(envelopesTable.createdAt),
    limit,
  });

  // A recipient outside the team reaches it through their own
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
      if (envelope.teamId === teamId) {
        return [
          {
            envelope,
            path: formatDocumentPath(envelope.id),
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
    .map(({ envelope, path }) => ({
      title: envelope.title,
      path,
      value: [envelope.id, envelope.title, ...envelope.recipients.map((r) => r.email)].join(" "),
    }));

  return results;
};
