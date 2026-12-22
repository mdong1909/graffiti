import type { DocumentStatus } from "@graffiti/db/enums";
import { adminFindDocumentAuditLogs } from "@graffiti/lib/server-only/admin/admin-find-document-audit-logs";
import { adminFindDocuments } from "@graffiti/lib/server-only/admin/admin-find-documents";
import { adminFindUnsealedDocuments } from "@graffiti/lib/server-only/admin/admin-find-unsealed-documents";
import type { AdminUnsealedDocument as AdminUnsealedDocumentRow } from "@graffiti/lib/server-only/admin/admin-find-unsealed-documents";
import type { TDocumentAuditLog } from "@graffiti/lib/types/document-audit-logs";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { nullWhenNotFound } from "../../errors";
import { adminType } from "../guard";
import { createPageId } from "../page-id";

const documentsPageId = createPageId(
  z.object({
    query: z
      .string()
      .optional()
      .catch(undefined)
      .transform((query) => query || undefined),
    page: z.number().int().min(1).catch(1),
    perPage: z.number().int().min(1).max(100).catch(20),
  }),
);

const unsealedDocumentsPageId = createPageId(
  z.object({
    page: z.number().int().min(1).catch(1),
    perPage: z.number().int().min(1).max(100).catch(20),
  }),
);

const auditLogsPageId = createPageId(
  z.object({
    envelopeId: z.string().min(1),
    recipientId: z.number().int().optional().catch(undefined),
    page: z.number().int().min(1).catch(1),
    perPage: z.number().int().min(1).max(100).catch(50),
  }),
);

export type AdminDocumentRecord = {
  id: string;
  title: string;
  status: DocumentStatus;
  ownerId: number;
  ownerName: string | null;
  ownerEmail: string;
  /**
   * ISO time.
   */
  createdAt: string;
  updatedAt: string;
};

export const adminDocumentDataView = dataView<AdminDocumentRecord>("AdminDocument")({
  id: true,
  title: true,
  status: true,
  ownerId: true,
  ownerName: true,
  ownerEmail: true,
  createdAt: true,
  updatedAt: true,
});

export type AdminDocument = Entity<typeof adminDocumentDataView, "AdminDocument">;

type PageFields = {
  id: string;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export type AdminDocumentsPageRecord = PageFields & {
  documents: Array<AdminDocumentRecord>;
};

export const adminDocumentsPageDataView = dataView<AdminDocumentsPageRecord>("AdminDocumentsPage")({
  id: true,
  documents: list(adminDocumentDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type AdminDocumentsPage = Entity<
  typeof adminDocumentsPageDataView,
  "AdminDocumentsPage",
  { documents: Array<AdminDocument> }
>;

export type AdminUnsealedDocumentRecord = {
  id: string;
  title: string;
  status: string;
  userId: number;
  teamId: number;
  ownerName: string | null;
  ownerEmail: string;
  /**
   * ISO times.
   */
  createdAt: string;
  updatedAt: string;
  lastSignedAt: string | null;
};

export const adminUnsealedDocumentDataView = dataView<AdminUnsealedDocumentRecord>(
  "AdminUnsealedDocument",
)({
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

export type AdminUnsealedDocument = Entity<
  typeof adminUnsealedDocumentDataView,
  "AdminUnsealedDocument"
>;

export type AdminUnsealedDocumentsPageRecord = PageFields & {
  documents: Array<AdminUnsealedDocumentRecord>;
};

export const adminUnsealedDocumentsPageDataView = dataView<AdminUnsealedDocumentsPageRecord>(
  "AdminUnsealedDocumentsPage",
)({
  id: true,
  documents: list(adminUnsealedDocumentDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type AdminUnsealedDocumentsPage = Entity<
  typeof adminUnsealedDocumentsPageDataView,
  "AdminUnsealedDocumentsPage",
  { documents: Array<AdminUnsealedDocument> }
>;

/**
 * One audit log entry. Its event data differs by type, so the whole parsed entry is JSON text
 * (`parseAdminAuditLog` reads it back).
 */
export type AdminDocumentAuditLogRecord = {
  id: string;
  auditLog: string;
};

export const adminDocumentAuditLogDataView = dataView<AdminDocumentAuditLogRecord>(
  "AdminDocumentAuditLog",
)({
  id: true,
  auditLog: true,
});

export type AdminDocumentAuditLog = Entity<
  typeof adminDocumentAuditLogDataView,
  "AdminDocumentAuditLog"
>;

export type AdminDocumentAuditLogsPageRecord = PageFields & {
  auditLogs: Array<AdminDocumentAuditLogRecord>;
};

export const adminDocumentAuditLogsPageDataView = dataView<AdminDocumentAuditLogsPageRecord>(
  "AdminDocumentAuditLogsPage",
)({
  id: true,
  auditLogs: list(adminDocumentAuditLogDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type AdminDocumentAuditLogsPage = Entity<
  typeof adminDocumentAuditLogsPageDataView,
  "AdminDocumentAuditLogsPage",
  { auditLogs: Array<AdminDocumentAuditLog> }
>;

export const adminDocumentType = adminType<AdminDocumentRecord>({
  view: adminDocumentDataView,
  byIds: async () => [],
});

export const adminDocumentsPageType = adminType<AdminDocumentsPageRecord>({
  view: adminDocumentsPageDataView,
  byIds: async ({ ids }) =>
    await Promise.all(
      ids.flatMap((id) => {
        const filters = documentsPageId.parse(id);

        if (!filters) {
          return [];
        }

        return [
          adminFindDocuments(filters).then((result) => ({
            id,
            ...pageFields(result),
            documents: result.data.map((envelope) => ({
              id: envelope.id,
              title: envelope.title,
              status: envelope.status,
              ownerId: envelope.userId,
              ownerName: envelope.user.name,
              ownerEmail: envelope.user.email,
              createdAt: envelope.createdAt.toISOString(),
              updatedAt: envelope.updatedAt.toISOString(),
            })),
          })),
        ];
      }),
    ),
  root: {
    name: "adminDocuments",
    id: (_ctx, args) => documentsPageId.fromArgs(args),
  },
});

export const adminUnsealedDocumentType = adminType<AdminUnsealedDocumentRecord>({
  view: adminUnsealedDocumentDataView,
  byIds: async () => [],
});

export const adminUnsealedDocumentsPageType = adminType<AdminUnsealedDocumentsPageRecord>({
  view: adminUnsealedDocumentsPageDataView,
  byIds: async ({ ids }) =>
    await Promise.all(
      ids.flatMap((id) => {
        const filters = unsealedDocumentsPageId.parse(id);

        if (!filters) {
          return [];
        }

        return [
          adminFindUnsealedDocuments(filters).then((result) => ({
            id,
            ...pageFields(result),
            documents: result.data.map(toAdminUnsealedDocumentRecord),
          })),
        ];
      }),
    ),
  root: {
    name: "adminUnsealedDocuments",
    id: (_ctx, args) => unsealedDocumentsPageId.fromArgs(args),
  },
});

export const adminDocumentAuditLogType = adminType<AdminDocumentAuditLogRecord>({
  view: adminDocumentAuditLogDataView,
  byIds: async () => [],
});

export const adminDocumentAuditLogsPageType = adminType<AdminDocumentAuditLogsPageRecord>({
  view: adminDocumentAuditLogsPageDataView,
  byIds: async ({ ids }) => {
    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = auditLogsPageId.parse(id);

        if (!filters) {
          return null;
        }

        const result = await adminFindDocumentAuditLogs(filters).catch(nullWhenNotFound);

        return (
          result && {
            id,
            ...pageFields(result),
            auditLogs: result.data.map(toAdminDocumentAuditLogRecord),
          }
        );
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: "adminDocumentAuditLogs",
    id: (_ctx, args) => auditLogsPageId.fromArgs(args),
  },
});

export const toAdminDocumentAuditLogRecord = (
  auditLog: TDocumentAuditLog,
): AdminDocumentAuditLogRecord => ({
  id: auditLog.id,
  auditLog: JSON.stringify(auditLog),
});

const toAdminUnsealedDocumentRecord = (
  document: AdminUnsealedDocumentRow,
): AdminUnsealedDocumentRecord => ({
  id: document.id,
  title: document.title,
  status: document.status,
  userId: document.userId,
  teamId: document.teamId,
  ownerName: document.ownerName,
  ownerEmail: document.ownerEmail,
  createdAt: document.createdAt.toISOString(),
  updatedAt: document.updatedAt.toISOString(),
  lastSignedAt: document.lastSignedAt?.toISOString() ?? null,
});

const pageFields = (result: {
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
}) => ({
  count: result.count,
  currentPage: result.currentPage,
  perPage: result.perPage,
  totalPages: result.totalPages,
});

export default [
  adminDocumentType,
  adminDocumentsPageType,
  adminUnsealedDocumentType,
  adminUnsealedDocumentsPageType,
  adminDocumentAuditLogType,
  adminDocumentAuditLogsPageType,
];
