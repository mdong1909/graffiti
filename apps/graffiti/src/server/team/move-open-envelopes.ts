import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { and, asc, eq, inArray, notInArray, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { documentAuditLogs, envelopes, teamMembers, teams, users } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";
import { memberHasPermission } from "./member-permission";

type MoveOpenEnvelopesOptions = {
  teamId: number;
  /** The people who are leaving. */
  userIds: Array<number>;
  requestMetadata: ApiRequestMetadata;
};

/**
 * Gives the drafts and documents still out for signing of people who are leaving to an admin who stays,
 * because nobody can sign a document whose sender is switched off. Finished documents keep their sender. Hold the
 * team's lock.
 */
export const moveOpenEnvelopes = async (
  tx: Tx,
  { teamId, userIds, requestMetadata }: MoveOpenEnvelopesOptions,
) => {
  const newSender = await findNewSender(tx, { teamId, leavingUserIds: userIds });

  const openEnvelopes = await tx
    .select({
      id: envelopes.id,
      userId: envelopes.userId,
      senderName: users.name,
      senderEmail: users.email,
    })
    .from(envelopes)
    .innerJoin(users, eq(users.id, envelopes.userId))
    .where(
      and(
        inArray(envelopes.userId, userIds),
        eq(envelopes.teamId, teamId),
        inArray(envelopes.status, [DocumentStatus.DRAFT, DocumentStatus.PENDING]),
      ),
    )
    .orderBy(asc(envelopes.id))
    .for("no key update", { of: envelopes });

  if (openEnvelopes.length === 0) {
    return;
  }

  await tx
    .update(envelopes)
    .set({
      userId: newSender.id,
    })
    .where(
      inArray(
        envelopes.id,
        openEnvelopes.map(({ id }) => id),
      ),
    );

  await tx.insert(documentAuditLogs).values(
    openEnvelopes.map((envelope) =>
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENDER_CHANGED,
        envelopeId: envelope.id,
        metadata: requestMetadata,
        data: {
          previousSenderName: envelope.senderName ?? "",
          previousSenderEmail: envelope.senderEmail,
          senderName: newSender.name ?? "",
          senderEmail: newSender.email,
        },
      }),
    ),
  );
};

/**
 * The estate's owner, or if their account is off, the admin who has been a member the longest. One who may send
 * documents comes first, since a council member who is an admin couldn't act on them. There is always one:
 * whoever would be the last cannot leave.
 */
const findNewSender = async (
  tx: Tx,
  { teamId, leavingUserIds }: { teamId: number; leavingUserIds: Array<number> },
) => {
  const [newSender] = await tx
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .innerJoin(teams, eq(teams.id, teamMembers.teamId))
    .where(
      and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.isAdmin, true),
        isActiveMember(teamMembers),
        sql`${users.banned} IS NOT TRUE`,
        notInArray(teamMembers.userId, leavingUserIds),
      ),
    )
    .orderBy(
      sql`(${memberHasPermission(teamMembers, "esignature.send")}) DESC`,
      sql`(${teams.ownerUserId} = ${users.id}) DESC`,
      asc(teamMembers.createdAt),
      asc(teamMembers.userId),
    )
    .limit(1);

  if (!newSender) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "The last admin's account cannot be switched off. Make someone else an admin first.",
    });
  }

  return newSender;
};
