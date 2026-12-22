import type { Recipient } from "@graffiti/shared/records/rows.ts";
import {
  DOCUMENT_AUDIT_LOG_TYPE,
  DOCUMENT_EMAIL_TYPE,
  RECIPIENT_DIFF_TYPE,
} from "@graffiti/shared/types/document-audit-logs.ts";
import { parseDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { and, asc, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentAuditLogs } from "../../../../db/schema/index";

export type GetDocumentCertificateAuditLogsOptions = {
  envelopeId: string;
};

export const getDocumentCertificateAuditLogs = async ({
  envelopeId,
}: GetDocumentCertificateAuditLogsOptions) => {
  const rawAuditLogs = await db.query.documentAuditLogs.findMany({
    where: and(
      eq(documentAuditLogs.envelopeId, envelopeId),
      inArray(documentAuditLogs.type, [
        DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED,
        DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_REJECTED,
        DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED,
        DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_OPENED,
        DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT,
        DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENT,
        DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_ACCESS_AUTH_2FA_VALIDATED,
        DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_REPLACED,
        DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_UPDATED,
      ]),
    ),
    orderBy: asc(documentAuditLogs.createdAt),
  });

  const auditLogs = rawAuditLogs.map((log) => parseDocumentAuditLogData(log));

  const groupedAuditLogs = {
    [DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED]: auditLogs.filter(
      (log) => log.type === DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED,
    ),
    [DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_REJECTED]: auditLogs.filter(
      (log) => log.type === DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_REJECTED,
    ),
    [DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_OPENED]: auditLogs.filter(
      (log) => log.type === DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_OPENED,
    ),
    [DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENT]: auditLogs.filter(
      (log) => log.type === DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENT,
    ),
    [DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED]: auditLogs.filter(
      (log) => log.type === DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED,
    ),
    [DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT]: auditLogs
      .filter((log) => log.type === DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT)
      .filter((log) => log.data.emailType !== DOCUMENT_EMAIL_TYPE.DOCUMENT_COMPLETED),
    [DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_ACCESS_AUTH_2FA_VALIDATED]: auditLogs.filter(
      (log) => log.type === DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_ACCESS_AUTH_2FA_VALIDATED,
    ),
    /** The events that gave a recipient's place to someone else. */
    handOvers: auditLogs.flatMap((log) => {
      const isHandOver =
        log.type === DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_REPLACED ||
        (log.type === DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_UPDATED &&
          log.data.changes.some((change) => change.type === RECIPIENT_DIFF_TYPE.EMAIL));

      return isHandOver ? [log] : [];
    }),
  } as const;

  return groupedAuditLogs;
};

type CertificateAuditLogs = Awaited<ReturnType<typeof getDocumentCertificateAuditLogs>>;

/**
 * When a recipient was asked to sign, opened the document and acted. Someone who took over a recipient's place keeps
 * its id, so what the person before them did is left out.
 */
export const findRecipientCertificateLogs = (
  auditLogs: CertificateAuditLogs,
  recipient: Pick<Recipient, "id" | "email">,
) => {
  const handOver = auditLogs.handOvers
    .filter((log) => log.data.recipientId === recipient.id)
    .at(-1);
  const documentSent = auditLogs.DOCUMENT_SENT.at(0);

  type RecipientLog = {
    createdAt: Date;
    data: {
      recipientId?: number;
      recipientEmail?: string;
    };
  };

  const isAfterHandOver = (log: RecipientLog) =>
    log.data.recipientId === recipient.id && (!handOver || log.createdAt >= handOver.createdAt);

  // An email that was already being sent can be logged for the previous person after the hand-over.
  const isToRecipient = (log: RecipientLog) =>
    isAfterHandOver(log) &&
    (!handOver || log.data.recipientEmail?.toLowerCase() === recipient.email.toLowerCase());

  return {
    emailed: auditLogs.EMAIL_SENT.find(isToRecipient) ?? null,
    // Changing a recipient's email in the draft counts as a hand-over too, but nobody was asked to sign then.
    sent:
      handOver && documentSent && handOver.createdAt > documentSent.createdAt
        ? handOver
        : (documentSent ?? null),
    opened: auditLogs.DOCUMENT_OPENED.find(isToRecipient) ?? null,
    completed: auditLogs.DOCUMENT_RECIPIENT_COMPLETED.find(isAfterHandOver) ?? null,
    rejected: auditLogs.DOCUMENT_RECIPIENT_REJECTED.find(isAfterHandOver) ?? null,
  };
};
