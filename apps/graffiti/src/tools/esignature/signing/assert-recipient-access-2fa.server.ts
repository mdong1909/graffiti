import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import type { Envelope, Recipient } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { TDocumentAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import { DocumentAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { extractDocumentAuthMethods } from "@graffiti/shared/utils/document-auth.ts";

import { db } from "../../../../db/client";
import { documentAuditLogs } from "../../../../db/schema/index";
import { assertRateLimit } from "../../../server/rate-limit/rate-limit-middleware";
import { verifyAccess2FACodeRateLimit } from "../../../server/rate-limit/rate-limits";
import { isAccessCodeValid } from "./recipient-access.server";

export type AssertRecipientAccess2FAOptions = {
  envelope: Pick<Envelope, "id" | "authOptions" | "teamId">;
  recipient: Pick<
    Recipient,
    "id" | "name" | "email" | "authOptions" | "envelopeId" | "userId" | "role" | "signingStatus"
  >;
  accessAuthOptions?: TDocumentAccessAuth;
  userId?: number;
  requestMetadata?: RequestMetadata;
};

/**
 * Throws unless the recipient passes the 2FA that their access auth requires before they complete the document.
 * Each code counts against a per-recipient attempt limit, so a wrong guess cannot be repeated without bound.
 * Writes a validated or failed audit log for each checked code.
 */
export const assertRecipientAccess2FA = async ({
  envelope,
  recipient,
  accessAuthOptions,
  userId,
  requestMetadata,
}: AssertRecipientAccess2FAOptions) => {
  const { derivedRecipientAccessAuth } = extractDocumentAuthMethods({
    documentAuth: envelope.authOptions,
    recipientAuth: recipient.authOptions,
  });

  if (!derivedRecipientAccessAuth.includes(DocumentAccessAuth.TWO_FACTOR_AUTH)) {
    return;
  }

  if (!accessAuthOptions) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Access authentication required",
    });
  }

  if (!recipient.email.trim()) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Recipient ${recipient.id} requires an email because they have auth requirements.`,
    });
  }

  assertRateLimit(
    await verifyAccess2FACodeRateLimit.check({
      ip: requestMetadata?.ipAddress ?? "unknown",
      identifier: String(recipient.id),
    }),
  );

  const isValid = await isAccessCodeValid({
    recipient,
    envelope,
    viewerId: userId,
    accessAuthOptions,
  });

  const auditLogData = {
    recipientId: recipient.id,
    recipientName: recipient.name,
    recipientEmail: recipient.email,
    method: getAccessAuth2FAMethod(accessAuthOptions),
  };

  if (!isValid) {
    await db.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_ACCESS_AUTH_2FA_FAILED,
        envelopeId: envelope.id,
        data: auditLogData,
      }),
    );

    throw new AppError(AppErrorCode.TWO_FACTOR_AUTH_FAILED, {
      message: "Invalid 2FA authentication",
    });
  }

  await db.insert(documentAuditLogs).values(
    createDocumentAuditLogData({
      type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_ACCESS_AUTH_2FA_VALIDATED,
      envelopeId: envelope.id,
      data: auditLogData,
    }),
  );
};

const getAccessAuth2FAMethod = (accessAuthOptions: TDocumentAccessAuth) => {
  if (accessAuthOptions.type !== DocumentAccessAuth.TWO_FACTOR_AUTH) {
    return undefined;
  }

  if (accessAuthOptions.method === "authenticator") {
    return "authenticator" as const;
  }

  return "email" as const;
};
