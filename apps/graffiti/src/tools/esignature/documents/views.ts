import { view } from "react-fate";

import type {
  DocumentAuditLog,
  DocumentAuditLogsPage,
  DocumentRow,
  DocumentsPage,
  Envelope,
  EnvelopeAttachment,
  EnvelopeItem,
  Recipient,
} from "../../../server/fate/server";
import type { DocumentsSearchParams } from "./list/documents-search-params";

export const RecipientView = view<Recipient>()({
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
  order: true,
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
  teamId: true,
  type: true,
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

export const EnvelopeAttachmentView = view<EnvelopeAttachment>()({
  id: true,
  type: true,
  label: true,
  data: true,
});

export const EnvelopeAttachmentListView = {
  items: {
    node: EnvelopeAttachmentView,
  },
} as const;

export const EnvelopeAttachmentsView = view<Envelope>()({
  id: true,
  attachments: EnvelopeAttachmentListView,
});

export const envelopeAttachmentsRequest = (envelopeId: string) =>
  ({
    envelope: {
      args: {
        id: envelopeId,
      },
      view: EnvelopeAttachmentsView,
    },
  }) as const;

/**
 * What a write answers with when the screen reloads what it shows itself.
 */
export const EnvelopeIdView = view<Envelope>()({
  id: true,
  envelopeId: true,
});

export const DocumentRowView = view<DocumentRow>()({
  id: true,
  envelopeId: true,
  teamId: true,
  title: true,
  status: true,
  source: true,
  externalId: true,
  folderId: true,
  userId: true,
  ownerName: true,
  ownerEmail: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
  deletedAt: true,
  recipients: true,
});

export const DocumentRowListView = {
  items: {
    node: DocumentRowView,
  },
} as const;

export const DocumentsPageView = view<DocumentsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  stats: true,
  leftSignatures: true,
  rows: DocumentRowListView,
});

/**
 * A page of the team's documents table with the count per status tab, as the page's URL filters pick it.
 */
export const documentsRequest = ({
  status,
  period,
  senderIds,
  page,
  perPage,
  query,
  sortBy,
  sortDirection,
}: DocumentsSearchParams) =>
  ({
    documents: {
      args: {
        status: status ?? undefined,
        period: period ?? undefined,
        senderIds: senderIds ?? undefined,
        page: page ?? undefined,
        perPage: perPage ?? undefined,
        query: query ?? undefined,
        sortBy: sortBy ?? undefined,
        sortDirection: sortDirection ?? undefined,
      },
      view: DocumentsPageView,
    },
  }) as const;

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
  filterForRecentActivity?: boolean;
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
