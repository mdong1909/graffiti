import type { TWebhookDocument } from "./webhook-payload.ts";

/**
 * Event types are stored as strings so a new event needs no database migration.
 *
 * A type is never changed in a breaking way once released. Publish a new type instead.
 */
export const WEBHOOK_EVENT_TYPE = {
  DOCUMENT_CREATED: "document.created",
  DOCUMENT_SENT: "document.sent",
  DOCUMENT_OPENED: "document.opened",
  DOCUMENT_SIGNED: "document.signed",
  DOCUMENT_RECIPIENT_COMPLETED: "document.recipient_completed",
  DOCUMENT_COMPLETED: "document.completed",
  DOCUMENT_REJECTED: "document.rejected",
  DOCUMENT_CANCELLED: "document.cancelled",
  DOCUMENT_REMINDER_SENT: "document.reminder_sent",
  RECIPIENT_EXPIRED: "recipient.expired",
  RECIPIENT_EXTERNAL_2FA_REQUESTED: "recipient.external_2fa_requested",
  TEMPLATE_CREATED: "template.created",
  TEMPLATE_UPDATED: "template.updated",
  TEMPLATE_DELETED: "template.deleted",
  TEMPLATE_USED: "template.used",
} as const;

export type TWebhookEventType = (typeof WEBHOOK_EVENT_TYPE)[keyof typeof WEBHOOK_EVENT_TYPE];

/**
 * The events a team picks for a webhook in the settings. Each one carries the document as its data and is queued
 * and retried.
 */
export const WEBHOOK_DOCUMENT_EVENT_TYPES = [
  WEBHOOK_EVENT_TYPE.DOCUMENT_CREATED,
  WEBHOOK_EVENT_TYPE.DOCUMENT_SENT,
  WEBHOOK_EVENT_TYPE.DOCUMENT_OPENED,
  WEBHOOK_EVENT_TYPE.DOCUMENT_SIGNED,
  WEBHOOK_EVENT_TYPE.DOCUMENT_RECIPIENT_COMPLETED,
  WEBHOOK_EVENT_TYPE.DOCUMENT_COMPLETED,
  WEBHOOK_EVENT_TYPE.DOCUMENT_REJECTED,
  WEBHOOK_EVENT_TYPE.DOCUMENT_CANCELLED,
  WEBHOOK_EVENT_TYPE.DOCUMENT_REMINDER_SENT,
  WEBHOOK_EVENT_TYPE.RECIPIENT_EXPIRED,
  WEBHOOK_EVENT_TYPE.TEMPLATE_CREATED,
  WEBHOOK_EVENT_TYPE.TEMPLATE_UPDATED,
  WEBHOOK_EVENT_TYPE.TEMPLATE_DELETED,
  WEBHOOK_EVENT_TYPE.TEMPLATE_USED,
] as const;

export type TWebhookDocumentEventType = (typeof WEBHOOK_DOCUMENT_EVENT_TYPES)[number];

/**
 * Event types that only one webhook per team can subscribe to.
 *
 * Each delivery makes the receiver act for a waiting person, so a second subscriber would act twice.
 */
export const WEBHOOK_SINGLE_SUBSCRIBER_EVENT_TYPES: Array<TWebhookEventType> = [
  WEBHOOK_EVENT_TYPE.RECIPIENT_EXTERNAL_2FA_REQUESTED,
];

export type TWebhookEventData = {
  [T in TWebhookDocumentEventType]: TWebhookDocument;
} & {
  [WEBHOOK_EVENT_TYPE.RECIPIENT_EXTERNAL_2FA_REQUESTED]: {
    envelopeId: string;
    recipientId: number;
    code: string;
    expiresAt: string;
  };
};

/**
 * Fields that hold a credential. The webhook logs store the request with these values replaced.
 */
export const WEBHOOK_REDACTED_FIELDS: {
  [T in TWebhookEventType]?: Array<keyof TWebhookEventData[T] & string>;
} = {
  [WEBHOOK_EVENT_TYPE.RECIPIENT_EXTERNAL_2FA_REQUESTED]: ["code"],
};

export type TWebhookEvent<T extends TWebhookEventType = TWebhookEventType> = {
  /**
   * Identifies the event. Stays the same when the event is delivered more than once.
   */
  id: string;
  type: T;
  /**
   * When the event happened, as an ISO 8601 string. The `webhook-timestamp` header holds the time of the delivery attempt.
   */
  timestamp: string;
  data: TWebhookEventData[T];
};

export const isWebhookDocumentEventType = (type: string): type is TWebhookDocumentEventType =>
  WEBHOOK_DOCUMENT_EVENT_TYPES.some((documentType) => documentType === type);
