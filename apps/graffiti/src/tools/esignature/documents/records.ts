import type {
  DocumentStatus,
  ReadStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import {
  DocumentDistributionMethod,
  DocumentSigningOrder,
} from "@graffiti/shared/records/enums.ts";
import type { TDocumentAuditLog } from "@graffiti/shared/types/document-audit-logs.ts";
import { ZDocumentAuditLogSchema } from "@graffiti/shared/types/document-audit-logs.ts";
import { ZRecipientAuthOptionsSchema } from "@graffiti/shared/types/document-auth.ts";
import type { TRecipientLite } from "@graffiti/shared/types/recipient.ts";
import { ZJsonTextSchema } from "@graffiti/shared/utils/json-text.ts";
import { z } from "zod";

/**
 * A recipient as fate sends it: dates as ISO text and `authOptions` as JSON text.
 */
export type RecipientData = {
  userId: number | null;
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
type DocumentRecipient = TRecipientLite & Pick<RecipientData, "userId">;

const toRecipientLite = (recipient: RecipientData): DocumentRecipient => ({
  userId: recipient.userId,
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

const ZDocumentMetaSchema = z.object({
  signingOrder: z.enum(DocumentSigningOrder),
  distributionMethod: z.enum(DocumentDistributionMethod),
});

/**
 * An envelope as the document page shows it.
 */
export type TDocumentPageEnvelope = {
  id: string;
  fileId: string;
  estateId: number;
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
  };
  recipients: Array<DocumentRecipient>;
  /** Who still has to act and whose account is switched off. */
  leftRecipientIds: Array<number>;
  documentMeta: z.infer<typeof ZDocumentMetaSchema>;
  envelopeItems: Array<{
    id: string;
    envelopeId: string;
    title: string;
    documentDataId: string;
  }>;
};

type DocumentPageEnvelopeData = {
  envelopeId: string;
  fileId: string;
  estateId: number;
  title: string;
  status: DocumentStatus;
  userId: number;
  ownerName: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  deletedAt: string | null;
  leftRecipientIds: string;
  documentMeta: string;
};

export const toDocumentPageEnvelope = (
  envelope: DocumentPageEnvelopeData,
  recipients: ReadonlyArray<RecipientData>,
  envelopeItems: TDocumentPageEnvelope["envelopeItems"],
): TDocumentPageEnvelope => ({
  id: envelope.envelopeId,
  fileId: envelope.fileId,
  estateId: envelope.estateId,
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
    id: envelope.estateId,
  },
  recipients: recipients.map(toRecipientLite),
  leftRecipientIds: ZJsonTextSchema.pipe(z.array(z.number()))
    .catch([])
    .parse(envelope.leftRecipientIds),
  documentMeta: ZJsonTextSchema.pipe(ZDocumentMetaSchema).parse(envelope.documentMeta),
  envelopeItems: [...envelopeItems],
});

const toDate = (value: string | null) => (value ? new Date(value) : null);
