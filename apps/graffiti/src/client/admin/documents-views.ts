import { ZDocumentAuditLogSchema } from "@graffiti/shared/types/document-audit-logs.ts";
import type { TDocumentAuditLog } from "@graffiti/shared/types/document-audit-logs.ts";
import { view } from "react-fate";
import { z } from "zod";

import type {
  AdminDocument,
  AdminDocumentAuditLog,
  AdminDocumentAuditLogsPage,
  AdminDocumentsPage,
  AdminResult,
  AdminUnsealedDocument,
  AdminUnsealedDocumentsPage,
} from "../../server/fate/server";

export const AdminResultView = view<AdminResult>()({
  id: true,
});

export const AdminDocumentView = view<AdminDocument>()({
  id: true,
  title: true,
  status: true,
  ownerId: true,
  ownerName: true,
  ownerEmail: true,
  createdAt: true,
  updatedAt: true,
});

export const AdminDocumentListView = {
  items: {
    node: AdminDocumentView,
  },
} as const;

export const AdminDocumentsPageView = view<AdminDocumentsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  documents: AdminDocumentListView,
});

/**
 * A page of every document, searched by title or by `recipient:`, `team:` and `user:` prefixes.
 */
export const adminDocumentsRequest = ({
  query,
  page,
  perPage,
}: {
  query?: string;
  page?: number;
  perPage?: number;
}) =>
  ({
    adminDocuments: {
      args: {
        query,
        page,
        perPage,
      },
      view: AdminDocumentsPageView,
    },
  }) as const;

export const AdminUnsealedDocumentView = view<AdminUnsealedDocument>()({
  id: true,
  title: true,
  status: true,
  userId: true,
  teamId: true,
  ownerName: true,
  ownerEmail: true,
  createdAt: true,
  updatedAt: true,
  lastSignedAt: true,
});

export const AdminUnsealedDocumentListView = {
  items: {
    node: AdminUnsealedDocumentView,
  },
} as const;

export const AdminUnsealedDocumentsPageView = view<AdminUnsealedDocumentsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  documents: AdminUnsealedDocumentListView,
});

/**
 * A page of the documents every recipient finished but nothing sealed.
 */
export const adminUnsealedDocumentsRequest = ({
  page,
  perPage,
}: {
  page?: number;
  perPage?: number;
}) =>
  ({
    adminUnsealedDocuments: {
      args: {
        page,
        perPage,
      },
      view: AdminUnsealedDocumentsPageView,
    },
  }) as const;

export const AdminDocumentAuditLogView = view<AdminDocumentAuditLog>()({
  id: true,
  auditLog: true,
});

export const AdminDocumentAuditLogListView = {
  items: {
    node: AdminDocumentAuditLogView,
  },
} as const;

export const AdminDocumentAuditLogsPageView = view<AdminDocumentAuditLogsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  auditLogs: AdminDocumentAuditLogListView,
});

/**
 * A page of a document's audit logs, all of them or one recipient's. Null when there is no such document.
 */
export const adminDocumentAuditLogsRequest = ({
  envelopeId,
  recipientId,
  page,
  perPage,
}: {
  envelopeId: string;
  recipientId?: number;
  page?: number;
  perPage?: number;
}) =>
  ({
    adminDocumentAuditLogs: {
      args: {
        envelopeId,
        recipientId,
        page,
        perPage,
      },
      view: AdminDocumentAuditLogsPageView,
    },
  }) as const;

const ZAuditLogJsonSchema = z
  .object({
    createdAt: z.coerce.date(),
  })
  .passthrough();

/**
 * An `AdminDocumentAuditLog`'s entry as the library typed it, its date a `Date` again.
 */
export const parseAdminAuditLog = (auditLog: string): TDocumentAuditLog =>
  ZDocumentAuditLogSchema.parse(ZAuditLogJsonSchema.parse(JSON.parse(auditLog)));
