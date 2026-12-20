import type { DocumentData, Envelope, Recipient } from '@prisma/client';

export type EnvelopeWithRecipients = Envelope & {
  recipients: Array<Recipient>;
};

export type EnvelopeWithRecipient = Envelope & {
  recipients: Array<Recipient>;
  documentData: DocumentData;
};
