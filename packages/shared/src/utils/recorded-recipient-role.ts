import {
  RECIPIENT_ROLE_SIGNING_REASONS,
  RECIPIENT_ROLES_DESCRIPTION,
} from "../constants/recipient-roles.ts";
import type { RecipientRole } from "../records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "../types/document-audit-logs.ts";
import type { TDocumentAuditLog } from "../types/document-audit-logs.ts";
import { isOneOf } from "./one-of.ts";

/**
 * How a certificate or audit log names a recipient's role. Viewers, approvers and assistants became signers when
 * their roles were removed, so someone who acted as one is named by what their completion or refusal recorded.
 */
export const describeRecordedRole = (
  recipient: { id: number; role: RecipientRole },
  auditLogs: ReadonlyArray<TDocumentAuditLog>,
) => {
  const recordedRole = auditLogs
    .flatMap((log) =>
      log.type === DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED ||
      log.type === DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_REJECTED
        ? [log.data]
        : [],
    )
    .find(({ recipientId }) => recipientId === recipient.id)?.recipientRole;

  if (isOneOf(REMOVED_ROLES, recordedRole)) {
    return REMOVED_ROLE_DESCRIPTIONS[recordedRole];
  }

  return {
    roleName: RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName,
    signingReason: RECIPIENT_ROLE_SIGNING_REASONS[recipient.role],
  };
};

const REMOVED_ROLES = ["VIEWER", "APPROVER", "ASSISTANT"] as const;

const REMOVED_ROLE_DESCRIPTIONS = {
  VIEWER: {
    roleName: "Viewer",
    signingReason: "I am a viewer of this document",
  },
  APPROVER: {
    roleName: "Approver",
    signingReason: "I am an approver of this document",
  },
  ASSISTANT: {
    roleName: "Assistant",
    signingReason: "I am an assistant of this document",
  },
} satisfies Record<(typeof REMOVED_ROLES)[number], { roleName: string; signingReason: string }>;
