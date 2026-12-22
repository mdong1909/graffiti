import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { isMemberManagerOrAbove } from "@graffiti/shared/utils/teams.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentAuditLogs, envelopes } from "../../../../db/schema/index";
import { jobs } from "../../../server/jobs/client";
import { getMemberRoles } from "../../../server/team/get-member-roles";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";

export type CancelDocumentOptions = {
  id: EnvelopeIdOptions;
  userId: number;
  teamId: number;
  reason?: string;
  requestMetadata: ApiRequestMetadata;
};

export const cancelDocument = async ({
  id,
  userId,
  teamId,
  reason,
  requestMetadata,
}: CancelDocumentOptions) => {
  // Resolve the envelope through the visibility-aware helper so the caller must
  // have read access (ownership OR team membership with sufficient visibility OR
  // team-email). This prevents cancelling a document the caller cannot see.
  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    userId,
    teamId,
    type: EnvelopeType.DOCUMENT,
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found",
    });
  }

  const isUserOwner = envelope.userId === userId;

  const teamRole = await getMemberRoles({
    teamId: envelope.teamId,
    reference: {
      type: "User",
      id: userId,
    },
  })
    .then((roles) => roles.teamRole)
    .catch(() => null);

  const isPrivilegedTeamMember = teamRole && isMemberManagerOrAbove(teamRole);

  // The document is visible to the caller, but cancelling requires elevated permissions.
  if (!isUserOwner && !isPrivilegedTeamMember) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not allowed",
    });
  }

  if (envelope.status !== DocumentStatus.PENDING) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Only pending documents can be cancelled",
    });
  }

  const updatedEnvelope = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(envelopes)
      .set({
        status: DocumentStatus.CANCELLED,
        completedAt: new Date(),
      })
      .where(eq(envelopes.id, envelope.id))
      .returning();

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        envelopeId: envelope.id,
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_CANCELLED,
        metadata: requestMetadata,
        data: {
          reason,
        },
      }),
    );

    return updated;
  });

  // Send cancellation emails to recipients via the resilient background job.
  await jobs.triggerJob({
    name: "send.document.cancelled.emails",
    payload: {
      envelopeId: envelope.id,
      cancellationReason: reason,
      requestMetadata: requestMetadata.requestMetadata,
    },
  });

  return updatedEnvelope;
};
