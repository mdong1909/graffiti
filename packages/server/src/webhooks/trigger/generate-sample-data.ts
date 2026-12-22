import {
  DocumentDistributionMethod,
  DocumentSigningOrder,
  DocumentSource,
  DocumentStatus,
  DocumentVisibility,
  ReadStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type { TWebhookDocumentEventType } from "@graffiti/shared/types/webhook-event.ts";
import { WEBHOOK_EVENT_TYPE } from "@graffiti/shared/types/webhook-event.ts";
import type { TWebhookDocument } from "@graffiti/shared/types/webhook-payload.ts";

type TWebhookRecipient = TWebhookDocument["recipients"][number];

/**
 * The document a test delivery carries, shaped like a real one for the event.
 */
export const generateSampleWebhookDocument = (
  event: TWebhookDocumentEventType,
  now = new Date(),
): TWebhookDocument => {
  const signer: TWebhookRecipient = {
    id: 51,
    envelopeId: "env_123",
    email: "signer@example.com",
    name: "Signer",
    token: "SIGNING_TOKEN",
    documentDeletedAt: null,
    expiresAt: null,
    expirationNotifiedAt: null,
    signedAt: null,
    authOptions: null,
    signingOrder: 1,
    rejectionReason: null,
    role: RecipientRole.SIGNER,
    readStatus: ReadStatus.NOT_OPENED,
    signingStatus: SigningStatus.NOT_SIGNED,
    sendStatus: SendStatus.NOT_SENT,
  };

  const sentSigner: TWebhookRecipient = {
    ...signer,
    sendStatus: SendStatus.SENT,
  };

  const signedSigner: TWebhookRecipient = {
    ...sentSigner,
    signedAt: now,
    readStatus: ReadStatus.OPENED,
    signingStatus: SigningStatus.SIGNED,
  };

  const document: TWebhookDocument = {
    envelopeId: "env_123",
    externalId: null,
    userId: 1,
    authOptions: null,
    formValues: null,
    visibility: DocumentVisibility.EVERYONE,
    title: "contract.pdf",
    status: DocumentStatus.DRAFT,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    deletedAt: null,
    teamId: null,
    source: DocumentSource.DOCUMENT,
    documentMeta: {
      id: "doc_meta_123",
      subject: "Please sign this document",
      message: "Hello, please review and sign this document.",
      timezone: "Etc/UTC",
      dateFormat: "yyyy-MM-dd hh:mm a",
      redirectUrl: null,
      signingOrder: DocumentSigningOrder.PARALLEL,
      allowDictateNextSigner: false,
      typedSignatureEnabled: true,
      uploadSignatureEnabled: true,
      drawSignatureEnabled: true,
      language: "en",
      distributionMethod: DocumentDistributionMethod.EMAIL,
      emailSettings: null,
    },
    recipients: [signer],
  };

  const pending = (recipient: TWebhookRecipient): TWebhookDocument => ({
    ...document,
    status: DocumentStatus.PENDING,
    recipients: [recipient],
  });

  const template = (title: string): TWebhookDocument => ({
    ...document,
    title,
    source: DocumentSource.TEMPLATE,
  });

  const samples: Record<TWebhookDocumentEventType, () => TWebhookDocument> = {
    [WEBHOOK_EVENT_TYPE.DOCUMENT_CREATED]: () => document,
    [WEBHOOK_EVENT_TYPE.DOCUMENT_SENT]: () => pending(sentSigner),
    [WEBHOOK_EVENT_TYPE.DOCUMENT_OPENED]: () =>
      pending({
        ...sentSigner,
        readStatus: ReadStatus.OPENED,
      }),
    [WEBHOOK_EVENT_TYPE.DOCUMENT_SIGNED]: () => pending(signedSigner),
    [WEBHOOK_EVENT_TYPE.DOCUMENT_RECIPIENT_COMPLETED]: () => pending(signedSigner),
    [WEBHOOK_EVENT_TYPE.DOCUMENT_COMPLETED]: () => ({
      ...document,
      status: DocumentStatus.COMPLETED,
      completedAt: now,
      recipients: [signedSigner],
    }),
    [WEBHOOK_EVENT_TYPE.DOCUMENT_REJECTED]: () => ({
      ...document,
      status: DocumentStatus.REJECTED,
      recipients: [
        {
          ...sentSigner,
          signedAt: now,
          readStatus: ReadStatus.OPENED,
          signingStatus: SigningStatus.REJECTED,
          rejectionReason: "I do not agree with the terms",
        },
      ],
    }),
    [WEBHOOK_EVENT_TYPE.DOCUMENT_CANCELLED]: () => ({
      ...pending(sentSigner),
      status: DocumentStatus.CANCELLED,
    }),
    [WEBHOOK_EVENT_TYPE.DOCUMENT_REMINDER_SENT]: () => pending(sentSigner),
    [WEBHOOK_EVENT_TYPE.RECIPIENT_EXPIRED]: () =>
      pending({
        ...sentSigner,
        readStatus: ReadStatus.OPENED,
        expiresAt: new Date(now.getTime() - 60_000),
        expirationNotifiedAt: now,
      }),
    [WEBHOOK_EVENT_TYPE.TEMPLATE_CREATED]: () => template("My Template"),
    [WEBHOOK_EVENT_TYPE.TEMPLATE_UPDATED]: () => template("My Updated Template"),
    [WEBHOOK_EVENT_TYPE.TEMPLATE_DELETED]: () => template("Deleted Template"),
    [WEBHOOK_EVENT_TYPE.TEMPLATE_USED]: () => template("Document from Template"),
  };

  return samples[event]();
};
