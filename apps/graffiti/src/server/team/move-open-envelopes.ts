import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { DocumentStatus, EnvelopeType, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { and, asc, eq, inArray, notInArray, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import {
  documentAuditLogs,
  documentMetas,
  envelopes,
  teamMembers,
  teams,
  users,
} from "../../../db/schema/index";
import { isActiveMember } from "./active-member";

type MoveOpenEnvelopesOptions = {
  teamId: number;
  /** The people who are leaving. */
  userIds: Array<number>;
  requestMetadata: ApiRequestMetadata;
};

/**
 * Gives the drafts, templates and documents still out for signing of people who are leaving to an admin who stays,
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
      type: envelopes.type,
      userId: envelopes.userId,
      documentMetaId: envelopes.documentMetaId,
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

  // Replies must not go to someone who left. Without an address of its own a document uses the team's.
  for (const { documentMetaId, senderEmail } of openEnvelopes) {
    await tx
      .update(documentMetas)
      .set({
        emailReplyTo: null,
      })
      .where(
        and(
          eq(documentMetas.id, documentMetaId),
          eq(sql`lower(${documentMetas.emailReplyTo})`, senderEmail.toLowerCase()),
        ),
      );
  }

  const movedDocuments = openEnvelopes.filter(({ type }) => type === EnvelopeType.DOCUMENT);

  if (movedDocuments.length === 0) {
    return;
  }

  await tx.insert(documentAuditLogs).values(
    movedDocuments.map((envelope) =>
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
 * The estate's owner, or if their account is off, the admin who has been a member the longest. There is always one:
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
        eq(teamMembers.role, TeamMemberRole.ADMIN),
        isActiveMember(teamMembers),
        sql`${users.banned} IS NOT TRUE`,
        notInArray(teamMembers.userId, leavingUserIds),
      ),
    )
    .orderBy(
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
