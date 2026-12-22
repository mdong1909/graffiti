import type {
  DocumentSource,
  DocumentStatus,
  DocumentVisibility,
  EnvelopeType,
  ReadStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import type { TDocumentAuditLog } from "@graffiti/shared/types/document-audit-logs.ts";
import { ZDocumentAuditLogSchema } from "@graffiti/shared/types/document-audit-logs.ts";
import { ZRecipientAuthOptionsSchema } from "@graffiti/shared/types/document-auth.ts";
import type { TRecipientLite } from "@graffiti/shared/types/recipient.ts";
import { z } from "zod";

import { ZJsonTextSchema } from "../../shared/json-text";

/**
 * A recipient as fate sends it: dates as ISO text and `authOptions` as JSON text.
 */
export type RecipientData = {
  id: number;
  envelopeId: string;
  email: string;
  name: string;
  role: RecipientRole;
  token: string;
  readStatus: ReadStatus;
  signingStatus: SigningStatus;
  sendStatus: SendStatus;
  signingOrder: number | null;
  rejectionReason: string | null;
  authOptions: string;
  signedAt: string | null;
  expiresAt: string | null;
  expirationNotifiedAt: string | null;
  documentDeletedAt: string | null;
};

/**
 * A recipient in the shape the document components took from tRPC.
 */
const toRecipientLite = (recipient: RecipientData): TRecipientLite => ({
  id: recipient.id,
  envelopeId: recipient.envelopeId,
  email: recipient.email,
  name: recipient.name,
  role: recipient.role,
  token: recipient.token,
  readStatus: recipient.readStatus,
  signingStatus: recipient.signingStatus,
  sendStatus: recipient.sendStatus,
  signingOrder: recipient.signingOrder,
  rejectionReason: recipient.rejectionReason,
  authOptions: ZRecipientAuthOptionsSchema.nullable()
    .catch(null)
    .parse(ZJsonTextSchema.catch(null).parse(recipient.authOptions)),
  signedAt: toDate(recipient.signedAt),
  expiresAt: toDate(recipient.expiresAt),
  expirationNotifiedAt: toDate(recipient.expirationNotifiedAt),
  documentDeletedAt: toDate(recipient.documentDeletedAt),
});

const ZRecipientDataListSchema = z.array(
  z.object({
    id: z.number(),
    envelopeId: z.string(),
    email: z.string(),
    name: z.string(),
    role: z.custom<RecipientRole>((value) => typeof value === "string"),
    token: z.string(),
    readStatus: z.custom<ReadStatus>((value) => typeof value === "string"),
    signingStatus: z.custom<SigningStatus>((value) => typeof value === "string"),
    sendStatus: z.custom<SendStatus>((value) => typeof value === "string"),
    signingOrder: z.number().nullable(),
    rejectionReason: z.string().nullable(),
    authOptions: z.string(),
    signedAt: z.string().nullable(),
    expiresAt: z.string().nullable(),
    expirationNotifiedAt: z.string().nullable(),
    documentDeletedAt: z.string().nullable(),
  }),
);

/**
 * A documents table or inbox row as fate sends it: dates as ISO text and its recipients as JSON text.
 */
export type DocumentRowData = {
  envelopeId: string;
  teamId: number;
  teamUrl: string;
  title: string;
  status: DocumentStatus;
  visibility: DocumentVisibility;
  source: DocumentSource;
  externalId: string | null;
  folderId: string | null;
  userId: number;
  ownerName: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  deletedAt: string | null;
  recipients: string;
};

/**
 * A row of the documents table, in the shape tRPC's `document.findDocumentsInternal` answered with.
 */
export type TDocumentRow = {
  envelopeId: string;
  teamId: number;
  title: string;
  status: DocumentStatus;
  visibility: DocumentVisibility;
  source: DocumentSource;
  externalId: string | null;
  folderId: string | null;
  userId: number;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
  deletedAt: Date | null;
  user: {
    id: number;
    name: string;
    email: string;
  };
  team: {
    id: number;
    url: string;
  };
  recipients: Array<TRecipientLite>;
};

export const toDocumentRow = (row: DocumentRowData): TDocumentRow => ({
  envelopeId: row.envelopeId,
  teamId: row.teamId,
  title: row.title,
  status: row.status,
  visibility: row.visibility,
  source: row.source,
  externalId: row.externalId,
  folderId: row.folderId,
  userId: row.userId,
  createdAt: new Date(row.createdAt),
  updatedAt: new Date(row.updatedAt),
  completedAt: toDate(row.completedAt),
  deletedAt: toDate(row.deletedAt),
  user: {
    id: row.userId,
    name: row.ownerName,
    email: row.ownerEmail,
  },
  team: {
    id: row.teamId,
    url: row.teamUrl,
  },
  recipients: ZJsonTextSchema.pipe(ZRecipientDataListSchema)
    .catch([])
    .parse(row.recipients)
    .map(toRecipientLite),
});

const ZDocumentStatsSchema = z.object({
  [ExtendedDocumentStatus.DRAFT]: z.number(),
  [ExtendedDocumentStatus.PENDING]: z.number(),
  [ExtendedDocumentStatus.COMPLETED]: z.number(),
  [ExtendedDocumentStatus.REJECTED]: z.number(),
  [ExtendedDocumentStatus.CANCELLED]: z.number(),
  [ExtendedDocumentStatus.EXPIRED]: z.number(),
  [ExtendedDocumentStatus.INBOX]: z.number(),
  [ExtendedDocumentStatus.ALL]: z.number(),
});

export type TDocumentStats = z.infer<typeof ZDocumentStatsSchema>;

export const EMPTY_DOCUMENT_STATS: TDocumentStats = {
  [ExtendedDocumentStatus.DRAFT]: 0,
  [ExtendedDocumentStatus.PENDING]: 0,
  [ExtendedDocumentStatus.COMPLETED]: 0,
  [ExtendedDocumentStatus.REJECTED]: 0,
  [ExtendedDocumentStatus.CANCELLED]: 0,
  [ExtendedDocumentStatus.EXPIRED]: 0,
  [ExtendedDocumentStatus.INBOX]: 0,
  [ExtendedDocumentStatus.ALL]: 0,
};

/**
 * The count per status tab, from the documents page's JSON text. Unreadable text counts nothing.
 */
export const parseDocumentStats = (stats: string): TDocumentStats =>
  ZJsonTextSchema.pipe(ZDocumentStatsSchema).catch(EMPTY_DOCUMENT_STATS).parse(stats);

/**
 * An audit log entry as fate sends it: `data` as JSON text and the time as ISO text.
 */
export type DocumentAuditLogData = {
  id: string;
  envelopeId: string | null;
  type: string;
  data: string;
  name: string | null;
  email: string | null;
  userId: number | null;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
};

/**
 * The typed audit log event, or null when the entry does not parse as one.
 */
export const toDocumentAuditLog = (log: DocumentAuditLogData): TDocumentAuditLog | null => {
  const parsed = ZDocumentAuditLogSchema.safeParse({
    ...log,
    data: ZJsonTextSchema.catch(null).parse(log.data),
    createdAt: new Date(log.createdAt),
  });

  return parsed.success ? parsed.data : null;
};

/**
 * An envelope as the document page shows it.
 */
export type TDocumentPageEnvelope = {
  id: string;
  teamId: number;
  type: EnvelopeType;
  title: string;
  status: DocumentStatus;
  userId: number;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
  deletedAt: Date | null;
  user: {
    id: number;
    name: string;
    email: string;
  };
  team: {
    id: number;
    url: string;
  };
  recipients: Array<TRecipientLite>;
  envelopeItems: Array<{
    id: string;
    envelopeId: string;
    title: string;
    order: number;
    documentDataId: string;
  }>;
};

type DocumentPageEnvelopeData = {
  envelopeId: string;
  teamId: number;
  teamUrl: string;
  type: EnvelopeType;
  title: string;
  status: DocumentStatus;
  userId: number;
  ownerName: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  deletedAt: string | null;
};

export const toDocumentPageEnvelope = (
  envelope: DocumentPageEnvelopeData,
  recipients: ReadonlyArray<RecipientData>,
  envelopeItems: TDocumentPageEnvelope["envelopeItems"],
): TDocumentPageEnvelope => ({
  id: envelope.envelopeId,
  teamId: envelope.teamId,
  type: envelope.type,
  title: envelope.title,
  status: envelope.status,
  userId: envelope.userId,
  createdAt: new Date(envelope.createdAt),
  updatedAt: new Date(envelope.updatedAt),
  completedAt: toDate(envelope.completedAt),
  deletedAt: toDate(envelope.deletedAt),
  user: {
    id: envelope.userId,
    name: envelope.ownerName,
    email: envelope.ownerEmail,
  },
  team: {
    id: envelope.teamId,
    url: envelope.teamUrl,
  },
  recipients: recipients.map(toRecipientLite),
  envelopeItems: [...envelopeItems],
});

const toDate = (value: string | null) => (value ? new Date(value) : null);
