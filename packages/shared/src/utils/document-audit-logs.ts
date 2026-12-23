import { isDeepEqual, unique } from "remeda";
import { match, P } from "ts-pattern";

import type { ApiRequestMetadata, RequestMetadata } from "../extract-request-metadata.ts";
import { RecipientRole } from "../records/enums.ts";
import type { DocumentAuditLog, DocumentMeta, Field, Recipient } from "../records/rows.ts";
import type {
  TDocumentAuditLog,
  TDocumentAuditLogContentDiffSchema,
  TDocumentAuditLogDocumentMetaDiffSchema,
  TDocumentAuditLogFieldDiffSchema,
  TDocumentAuditLogRecipientDiffSchema,
} from "../types/document-audit-logs.ts";
import {
  CONTENT_DIFF_TYPE,
  DOCUMENT_AUDIT_LOG_TYPE,
  DOCUMENT_META_DIFF_TYPE,
  FIELD_DIFF_TYPE,
  RECIPIENT_DIFF_TYPE,
  ZDocumentAuditLogSchema,
} from "../types/document-audit-logs.ts";
import { ZRecipientAuthOptionsSchema } from "../types/document-auth.ts";
import type { TEnvelopeContentMeta } from "../types/envelope-content-meta.ts";
import type { ValueOf } from "../types/value-of.ts";
import { logger } from "./logger.ts";

type CreateDocumentAuditLogDataOptions<T = TDocumentAuditLog["type"]> = {
  envelopeId: string;
  type: T;
  data: Extract<TDocumentAuditLog, { type: T }>["data"];
  user?: { email?: string | null; id?: number | null; name?: string | null } | null;
  requestMetadata?: RequestMetadata;
  metadata?: ApiRequestMetadata;
};

export type CreateDocumentAuditLogDataResponse = Pick<
  DocumentAuditLog,
  "type" | "ipAddress" | "userAgent" | "email" | "userId" | "name" | "envelopeId"
> & {
  data: TDocumentAuditLog["data"];
};

export const createDocumentAuditLogData = <T extends TDocumentAuditLog["type"]>({
  envelopeId,
  type,
  data,
  user,
  requestMetadata,
  metadata,
}: CreateDocumentAuditLogDataOptions<T>): CreateDocumentAuditLogDataResponse => {
  let userId: number | null = metadata?.auditUser?.id || null;
  let email: string | null = metadata?.auditUser?.email || null;
  let name: string | null = metadata?.auditUser?.name || null;

  // Prioritize explicit user parameter over metadata audit user.
  if (user) {
    userId = user.id || null;
    email = user.email || null;
    name = user.name || null;
  }

  const ipAddress = metadata?.requestMetadata.ipAddress ?? requestMetadata?.ipAddress ?? null;
  const userAgent = metadata?.requestMetadata.userAgent ?? requestMetadata?.userAgent ?? null;

  return {
    type,
    data,
    envelopeId,
    userId,
    email,
    name,
    userAgent,
    ipAddress,
  };
};

/**
 * Parse a raw document audit log from the database, to a typed audit log.
 *
 * @param auditLog raw audit log from the database.
 */
export const parseDocumentAuditLogData = (auditLog: DocumentAuditLog): TDocumentAuditLog => {
  const data = ZDocumentAuditLogSchema.safeParse(auditLog);

  // Handle any required migrations here.
  if (!data.success) {
    // Todo: Alert us.
    logger.error(data.error);
    throw new Error("Migration required");
  }

  return data.data;
};

type PartialRecipient = Pick<Recipient, "email" | "name" | "role" | "authOptions">;

export const diffRecipientChanges = (
  oldRecipient: PartialRecipient,
  newRecipient: PartialRecipient,
): Array<TDocumentAuditLogRecipientDiffSchema> => {
  const diffs: Array<TDocumentAuditLogRecipientDiffSchema> = [];

  const oldAuthOptions = ZRecipientAuthOptionsSchema.parse(oldRecipient.authOptions);
  const oldAccessAuth = oldAuthOptions.accessAuth;

  const newAuthOptions = ZRecipientAuthOptionsSchema.parse(newRecipient.authOptions);
  const newAccessAuth =
    newAuthOptions?.accessAuth === undefined ? oldAccessAuth : newAuthOptions.accessAuth;
  if (!isDeepEqual(oldAccessAuth, newAccessAuth)) {
    diffs.push({
      type: RECIPIENT_DIFF_TYPE.ACCESS_AUTH,
      from: oldAccessAuth ?? "",
      to: newAccessAuth ?? "",
    });
  }

  if (oldRecipient.email !== newRecipient.email) {
    diffs.push({
      type: RECIPIENT_DIFF_TYPE.EMAIL,
      from: oldRecipient.email,
      to: newRecipient.email,
    });
  }

  if (oldRecipient.role !== newRecipient.role) {
    diffs.push({
      type: RECIPIENT_DIFF_TYPE.ROLE,
      from: oldRecipient.role,
      to: newRecipient.role,
    });
  }

  if (oldRecipient.name !== newRecipient.name) {
    diffs.push({
      type: RECIPIENT_DIFF_TYPE.NAME,
      from: oldRecipient.name,
      to: newRecipient.name,
    });
  }

  return diffs;
};

const toContentDiffValue = (value: unknown) => {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  return JSON.stringify(value);
};

type ContentDiffSource = {
  contentMeta: TEnvelopeContentMeta;
  dataContentId?: string | null;
};

export const diffContentChanges = (
  oldContent: ContentDiffSource,
  newContent: ContentDiffSource,
): Array<TDocumentAuditLogContentDiffSchema> => {
  const diffs: Array<TDocumentAuditLogContentDiffSchema> = [];

  const oldValues: Partial<Record<string, ValueOf<TEnvelopeContentMeta>>> = oldContent.contentMeta;
  const newValues: Partial<Record<string, ValueOf<TEnvelopeContentMeta>>> = newContent.contentMeta;

  // Sorted so a given change always produces the same record.
  const propertyKeys = unique([...Object.keys(oldValues), ...Object.keys(newValues)]).sort();

  for (const key of propertyKeys) {
    const fromValue = toContentDiffValue(oldValues[key]);
    const toValue = toContentDiffValue(newValues[key]);

    if (fromValue !== toValue) {
      diffs.push({ type: CONTENT_DIFF_TYPE.PROPERTY, key, from: fromValue, to: toValue });
    }
  }

  const fromDataContentId = oldContent.dataContentId ?? null;
  const toDataContentId = newContent.dataContentId ?? null;

  if (fromDataContentId !== toDataContentId) {
    diffs.push({
      type: CONTENT_DIFF_TYPE.PROPERTY,
      key: "dataContentId",
      from: fromDataContentId,
      to: toDataContentId,
    });
  }

  return diffs;
};

// Numeric columns are strings.
type DiffableField = Pick<Field, "page" | "groupId" | "externalId"> &
  Record<"positionX" | "positionY" | "width" | "height", { toString: () => string }>;

export const diffFieldChanges = (
  oldField: DiffableField,
  newField: DiffableField,
): Array<TDocumentAuditLogFieldDiffSchema> => {
  const diffs: Array<TDocumentAuditLogFieldDiffSchema> = [];

  if (
    oldField.page !== newField.page ||
    Number(oldField.positionX) !== Number(newField.positionX) ||
    Number(oldField.positionY) !== Number(newField.positionY)
  ) {
    diffs.push({
      type: FIELD_DIFF_TYPE.POSITION,
      from: {
        page: oldField.page,
        positionX: Number(oldField.positionX),
        positionY: Number(oldField.positionY),
      },
      to: {
        page: newField.page,
        positionX: Number(newField.positionX),
        positionY: Number(newField.positionY),
      },
    });
  }

  if (
    Number(oldField.width) !== Number(newField.width) ||
    Number(oldField.height) !== Number(newField.height)
  ) {
    diffs.push({
      type: FIELD_DIFF_TYPE.DIMENSION,
      from: {
        width: Number(oldField.width),
        height: Number(oldField.height),
      },
      to: {
        width: Number(newField.width),
        height: Number(newField.height),
      },
    });
  }

  if (oldField.groupId !== newField.groupId) {
    diffs.push({
      type: FIELD_DIFF_TYPE.GROUP_ID,
      from: oldField.groupId,
      to: newField.groupId,
    });
  }

  if (oldField.externalId !== newField.externalId) {
    diffs.push({
      type: FIELD_DIFF_TYPE.EXTERNAL_ID,
      from: oldField.externalId,
      to: newField.externalId,
    });
  }

  return diffs;
};

export const diffDocumentMetaChanges = (
  oldData: Partial<DocumentMeta> = {},
  newData: DocumentMeta,
): Array<TDocumentAuditLogDocumentMetaDiffSchema> => {
  const diffs: Array<TDocumentAuditLogDocumentMetaDiffSchema> = [];

  const oldDateFormat = oldData?.dateFormat ?? "";
  const oldMessage = oldData?.message ?? "";
  const oldSubject = oldData?.subject ?? "";
  const oldTimezone = oldData?.timezone ?? "";
  const oldRedirectUrl = oldData?.redirectUrl ?? "";
  const oldEmailReplyTo = oldData?.emailReplyTo || null;
  const oldEmailSettings = oldData?.emailSettings || null;

  const newDateFormat = newData?.dateFormat ?? "";
  const newMessage = newData?.message ?? "";
  const newSubject = newData?.subject ?? "";
  const newTimezone = newData?.timezone ?? "";
  const newRedirectUrl = newData?.redirectUrl ?? "";
  const newEmailReplyTo = newData?.emailReplyTo || null;
  const newEmailSettings = newData?.emailSettings || null;

  if (oldDateFormat !== newDateFormat) {
    diffs.push({
      type: DOCUMENT_META_DIFF_TYPE.DATE_FORMAT,
      from: oldData?.dateFormat ?? "",
      to: newData.dateFormat,
    });
  }

  if (oldMessage !== newMessage) {
    diffs.push({
      type: DOCUMENT_META_DIFF_TYPE.MESSAGE,
      from: oldMessage,
      to: newMessage,
    });
  }

  if (oldSubject !== newSubject) {
    diffs.push({
      type: DOCUMENT_META_DIFF_TYPE.SUBJECT,
      from: oldSubject,
      to: newSubject,
    });
  }

  if (oldTimezone !== newTimezone) {
    diffs.push({
      type: DOCUMENT_META_DIFF_TYPE.TIMEZONE,
      from: oldTimezone,
      to: newTimezone,
    });
  }

  if (oldRedirectUrl !== newRedirectUrl) {
    diffs.push({
      type: DOCUMENT_META_DIFF_TYPE.REDIRECT_URL,
      from: oldRedirectUrl,
      to: newRedirectUrl,
    });
  }

  if (oldEmailReplyTo !== newEmailReplyTo) {
    diffs.push({
      type: DOCUMENT_META_DIFF_TYPE.EMAIL_REPLY_TO,
      from: oldEmailReplyTo,
      to: newEmailReplyTo,
    });
  }

  if (!isDeepEqual(oldEmailSettings, newEmailSettings)) {
    diffs.push({
      type: DOCUMENT_META_DIFF_TYPE.EMAIL_SETTINGS,
      from: JSON.stringify(oldEmailSettings),
      to: JSON.stringify(newEmailSettings),
    });
  }

  return diffs;
};

/**
 * Formats the audit log into a description of the action.
 *
 * Provide a userId to prefix the action with the user, example 'X did Y'.
 */
export const formatDocumentAuditLogAction = (auditLog: TDocumentAuditLog, userId?: number) => {
  const isCurrentUser = userId === auditLog.userId;
  const user = auditLog.name || auditLog.email || "";

  const prefix = isCurrentUser ? "You" : user || "";

  const description = match(auditLog)
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.CONTENT_CREATED }, () => ({
      anonymous: `A content was added`,
      you: "You added a content",
      user: `${user} added a content`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.CONTENT_DELETED }, () => ({
      anonymous: `A content was removed`,
      you: "You removed a content",
      user: `${user} removed a content`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.CONTENT_UPDATED }, () => ({
      anonymous: `A content was updated`,
      you: "You updated a content",
      user: `${user} updated a content`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.FIELD_CREATED }, () => ({
      anonymous: `A field was added`,
      you: "You added a field",
      user: `${user} added a field`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.FIELD_DELETED }, () => ({
      anonymous: `A field was removed`,
      you: "You removed a field",
      user: `${user} removed a field`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.FIELD_UPDATED }, () => ({
      anonymous: `A field was updated`,
      you: "You updated a field",
      user: `${user} updated a field`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_CREATED }, () => ({
      anonymous: `A recipient was added`,
      you: "You added a recipient",
      user: `${user} added a recipient`,
    }))
    .with(
      {
        type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_DELETED,
        data: { removedByAdmin: P.when((removedByAdmin) => removedByAdmin === true) },
      },
      () => ({
        anonymous: `A recipient was removed by an administrator`,
        you: "You removed a recipient as an administrator",
        user: `${user} removed a recipient as an administrator`,
      }),
    )
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_DELETED }, () => ({
      anonymous: `A recipient was removed`,
      you: "You removed a recipient",
      user: `${user} removed a recipient`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_UPDATED }, () => ({
      anonymous: `A recipient was updated`,
      you: "You updated a recipient",
      user: `${user} updated a recipient`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_REPLACED }, ({ data }) => {
      const previous = data.previousRecipientName || data.previousRecipientEmail;
      const current = data.recipientName || data.recipientEmail;

      return {
        anonymous: `${previous} was replaced by ${current}`,
        you: `You replaced ${previous} with ${current}`,
        user: `${user} replaced ${previous} with ${current}`,
      };
    })
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENDER_CHANGED }, ({ data }) => {
      const previous = data.previousSenderName || data.previousSenderEmail;
      const message = `The sender changed from ${previous} to ${data.senderName || data.senderEmail}, because ${previous}'s account was switched off`;

      return {
        anonymous: message,
        you: message,
        user: message,
      };
    })
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_CREATED }, () => ({
      anonymous: `Document created`,
      you: "You created the document",
      user: `${user} created the document`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_DELETED }, () => ({
      anonymous: `Document deleted`,
      you: "You deleted the document",
      user: `${user} deleted the document`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_CANCELLED }, () => ({
      anonymous: `Document cancelled`,
      you: "You cancelled the document",
      user: `${user} cancelled the document`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELDS_AUTO_INSERTED }, () => ({
      anonymous: `System auto inserted fields`,
      you: `System auto inserted fields`,
      user: `System auto inserted fields`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED }, () => ({
      anonymous: `Field signed`,
      you: "You signed a field",
      user: `${user} signed a field`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_UNINSERTED }, () => ({
      anonymous: `Field unsigned`,
      you: "You unsigned a field",
      user: `${user} unsigned a field`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_PREFILLED }, () => ({
      anonymous: `Field prefilled by assistant`,
      you: "You prefilled a field",
      user: `${user} prefilled a field`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_VISIBILITY_UPDATED }, () => ({
      anonymous: `Document visibility updated`,
      you: "You updated the document visibility",
      user: `${user} updated the document visibility`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_GLOBAL_AUTH_ACCESS_UPDATED }, () => ({
      anonymous: `Document access auth updated`,
      you: "You updated the document access auth requirements",
      user: `${user} updated the document access auth requirements`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_GLOBAL_AUTH_ACTION_UPDATED }, () => ({
      anonymous: `Document signing auth updated`,
      you: "You updated the document signing auth requirements",
      user: `${user} updated the document signing auth requirements`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_META_UPDATED }, () => ({
      anonymous: `Document updated`,
      you: "You updated the document",
      user: `${user} updated the document`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_OPENED }, () => ({
      anonymous: `Document opened`,
      you: "You opened the document",
      user: `${user} opened the document`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_VIEWED }, () => ({
      anonymous: `Document viewed`,
      you: "You viewed the document",
      user: `${user} viewed the document`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_TITLE_UPDATED }, () => ({
      anonymous: `Document title updated`,
      you: "You updated the document title",
      user: `${user} updated the document title`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_EXTERNAL_ID_UPDATED }, () => ({
      anonymous: `Document external ID updated`,
      you: "You updated the document external ID",
      user: `${user} updated the document external ID`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENT }, () => ({
      anonymous: `Document sent`,
      you: "You sent the document",
      user: `${user} sent the document`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_MOVED_TO_TEAM }, () => ({
      anonymous: `Document moved to team`,
      you: "You moved the document to team",
      user: `${user} moved the document to team`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED }, ({ data }) => {
      const confirmation = match(data.confirmedWith)
        .with("PASSWORD", () => ", confirmed with their password")
        .with("PASSKEY", () => ", confirmed with their passkey")
        .with(undefined, () => "")
        .exhaustive();

      const yourConfirmation = confirmation.replace("their", "your");

      return (
        match(data.recipientRole)
          .with(RecipientRole.SIGNER, () => ({
            anonymous: `Recipient signed the document${confirmation}`,
            you: `You signed the document${yourConfirmation}`,
            user: `${user} signed the document${confirmation}`,
          }))
          .with(RecipientRole.VIEWER, () => ({
            anonymous: `Recipient viewed the document${confirmation}`,
            you: `You viewed the document${yourConfirmation}`,
            user: `${user} viewed the document${confirmation}`,
          }))
          // The role is gone, but what past approvers did must still read as approving.
          .with("APPROVER", () => ({
            anonymous: `Recipient approved the document${confirmation}`,
            you: `You approved the document${yourConfirmation}`,
            user: `${user} approved the document${confirmation}`,
          }))
          .with(RecipientRole.CC, () => ({
            anonymous: `Recipient CC'd the document`,
            you: `You CC'd the document`,
            user: `${user} CC'd the document`,
          }))
          .otherwise(() => ({
            anonymous: `Recipient completed their task${confirmation}`,
            you: `You completed your task${yourConfirmation}`,
            user: `${user} completed their task${confirmation}`,
          }))
      );
    })
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_REJECTED }, ({ data }) => {
      if (data.isExternal) {
        const onBehalfOf = data.onBehalfOfUserName || data.onBehalfOfUserEmail;

        if (onBehalfOf) {
          return {
            anonymous: `The document was rejected externally by ${onBehalfOf} on behalf of the recipient`,
            you: `The document was rejected externally by ${onBehalfOf} on behalf of the recipient`,
            user: `The document was rejected externally by ${onBehalfOf} on behalf of ${user}`,
          };
        }

        return {
          anonymous: "Recipient rejected the document externally",
          you: "The document was rejected externally on behalf of the recipient",
          user: `The document was rejected externally on behalf of ${user}`,
        };
      }

      return {
        anonymous: "Recipient rejected the document",
        you: "You rejected the document",
        user: `${user} rejected the document`,
      };
    })
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_ACCESS_AUTH_2FA_REQUESTED }, () => ({
      anonymous: "Recipient requested a 2FA token for the document",
      you: "You requested a 2FA token for the document",
      user: `${user} requested a 2FA token for the document`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_ACCESS_AUTH_2FA_VALIDATED }, () => ({
      anonymous: "Recipient validated a 2FA token for the document",
      you: "You validated a 2FA token for the document",
      user: `${user} validated a 2FA token for the document`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_ACCESS_AUTH_2FA_FAILED }, () => ({
      anonymous: "Recipient failed to validate a 2FA token for the document",
      you: "You failed to validate a 2FA token for the document",
      user: `${user} failed to validate a 2FA token for the document`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT }, ({ data }) => {
      if (data.isResending) {
        return {
          anonymous: `Email resent`,
          you: `You resent an email to ${data.recipientEmail}`,
          user: `${user} resent an email to ${data.recipientEmail}`,
        };
      }
      return {
        anonymous: `Email sent`,
        you: `You sent an email to ${data.recipientEmail}`,
        user: `${user} sent an email to ${data.recipientEmail}`,
      };
    })
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_COMPLETED }, () => ({
      anonymous: `Document completed`,
      you: `Document completed`,
      user: `Document completed`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.ENVELOPE_ITEM_CREATED }, ({ data }) => ({
      anonymous: `Envelope item created`,
      you: `You created an envelope item with title ${data.envelopeItemTitle}`,
      user: `${user} created an envelope item with title ${data.envelopeItemTitle}`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.ENVELOPE_ITEM_DELETED }, ({ data }) => ({
      anonymous: `Envelope item deleted`,
      you: `You deleted an envelope item with title ${data.envelopeItemTitle}`,
      user: `${user} deleted an envelope item with title ${data.envelopeItemTitle}`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.ENVELOPE_ITEM_UPDATED }, () => ({
      anonymous: `Envelope item updated`,
      you: "You updated an envelope item",
      user: `${user} updated an envelope item`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.ENVELOPE_ITEM_PDF_REPLACED }, ({ data }) => ({
      anonymous: `Envelope item PDF replaced`,
      you: `You replaced the PDF for envelope item ${data.envelopeItemTitle}`,
      user: `${user} replaced the PDF for envelope item ${data.envelopeItemTitle}`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_EXPIRED }, ({ data }) => ({
      anonymous: `Recipient signing window expired`,
      you: `Signing window expired for ${data.recipientName || data.recipientEmail}`,
      user: `Signing window expired for ${data.recipientName || data.recipientEmail}`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_DELEGATED_OWNER_CREATED }, ({ data }) => {
      const message = `The document ownership was delegated to ${data.delegatedOwnerName || data.delegatedOwnerEmail} on behalf of ${data.teamName}`;
      return {
        anonymous: message,
        you: message,
        user: message,
      };
    })
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_AUTHENTICATED }, () => ({
      anonymous: "Recipient authenticated with the signing provider",
      you: "You authenticated with the signing provider",
      user: `${user} authenticated with the signing provider`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_AUTHENTICATION_FAILED }, () => ({
      anonymous: `Recipient's signing provider authentication failed`,
      you: "Your signing provider authentication failed",
      user: `${user}'s signing provider authentication failed`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_SIGN_REQUESTED }, () => ({
      anonymous: "Recipient requested a remote signature",
      you: "You requested a remote signature",
      user: `${user} requested a remote signature`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_AUTHORIZED }, () => ({
      anonymous: "Recipient authorised the remote signature",
      you: "You authorised the remote signature",
      user: `${user} authorised the remote signature`,
    }))
    .with({ type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_SIGNED }, () => ({
      anonymous: `Recipient's remote signature was applied`,
      you: "Your remote signature was applied",
      user: `${user}'s remote signature was applied`,
    }))
    .exhaustive();

  let selectedDescription = description.anonymous;

  if (isCurrentUser) {
    selectedDescription = description.you;
  } else if (user) {
    selectedDescription = description.user;
  }

  return {
    prefix,
    description: selectedDescription,
  };
};
