import { view } from "react-fate";

import type {
  DocumentAuditLog,
  DocumentAuditLogsPage,
  Envelope,
  EnvelopeItem,
  Recipient,
} from "../../../server/fate/server";

export const RecipientView = view<Recipient>()({
  userId: true,
  id: true,
  envelopeId: true,
  email: true,
  name: true,
  role: true,
  token: true,
  readStatus: true,
  signingStatus: true,
  sendStatus: true,
  signingOrder: true,
  rejectionReason: true,
  authOptions: true,
  signedAt: true,
  expiresAt: true,
  expirationNotifiedAt: true,
  documentDeletedAt: true,
});

export const RecipientListView = {
  items: {
    node: RecipientView,
  },
} as const;

export const EnvelopeItemView = view<EnvelopeItem>()({
  id: true,
  envelopeId: true,
  title: true,
  documentDataId: true,
});

export const EnvelopeItemListView = {
  items: {
    node: EnvelopeItemView,
  },
} as const;

/**
 * What the document page shows of an envelope, and what every write from it reads back.
 */
export const DocumentPageEnvelopeView = view<Envelope>()({
  id: true,
  envelopeId: true,
  fileId: true,
  estateId: true,
  title: true,
  status: true,
  userId: true,
  ownerName: true,
  ownerEmail: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
  deletedAt: true,
  recipients: RecipientListView,
  leftRecipientIds: true,
  /** How it was sent, and in what order they sign. */
  documentMeta: true,
  envelopeItems: EnvelopeItemListView,
});

/**
 * One envelope as read in the viewer's team, or null when the viewer may not read it there.
 */
export const envelopeRequest = (envelopeId: string) =>
  ({
    envelope: {
      args: {
        id: envelopeId,
      },
      view: DocumentPageEnvelopeView,
    },
  }) as const;

/**
 * What a write answers with when the screen reloads what it shows itself.
 */
export const EnvelopeIdView = view<Envelope>()({
  id: true,
  envelopeId: true,
  fileId: true,
});

export const DocumentAuditLogView = view<DocumentAuditLog>()({
  id: true,
  envelopeId: true,
  type: true,
  data: true,
  name: true,
  email: true,
  userId: true,
  userAgent: true,
  ipAddress: true,
  createdAt: true,
});

export const DocumentAuditLogListView = {
  items: {
    node: DocumentAuditLogView,
  },
} as const;

export const DocumentAuditLogsPageView = view<DocumentAuditLogsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  nextCursor: true,
  logs: DocumentAuditLogListView,
});

export type TDocumentAuditLogsRequestFilters = {
  envelopeId: string;
  page?: number;
  perPage?: number;
  cursor?: string;
  orderByColumn?: "createdAt" | "type";
  orderByDirection?: "asc" | "desc";
};

/**
 * A page of an envelope's audit log, or null when the viewer may not read the envelope in the team.
 */
export const documentAuditLogsRequest = (filters: TDocumentAuditLogsRequestFilters) =>
  ({
    documentAuditLogs: {
      args: {
        ...filters,
      },
      view: DocumentAuditLogsPageView,
    },
  }) as const;
