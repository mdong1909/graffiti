import { db } from "@graffiti/db";
import { FieldType } from "@graffiti/db/enums";
import type {
  DocumentSource,
  DocumentStatus,
  DocumentVisibility,
  EnvelopeType,
  ReadStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
  TemplateType,
} from "@graffiti/db/enums";
import { fields as fieldsTable } from "@graffiti/db/schema";
import type {
  EnvelopeItem as EnvelopeItemRow,
  Recipient as RecipientRow,
} from "@graffiti/db/types";
import { findDocumentAuditLogs } from "@graffiti/lib/server-only/document/find-document-audit-logs";
import { findDocuments } from "@graffiti/lib/server-only/document/find-documents";
import { findInbox } from "@graffiti/lib/server-only/document/find-inbox";
import { getInboxCount } from "@graffiti/lib/server-only/document/get-inbox-count";
import { getStats } from "@graffiti/lib/server-only/document/get-stats";
import { findAttachmentsByEnvelopeId } from "@graffiti/lib/server-only/envelope-attachment/find-attachments-by-envelope-id";
import { getEditorEnvelopeById } from "@graffiti/lib/server-only/envelope/get-editor-envelope-by-id";
import { getEnvelopeWhere } from "@graffiti/lib/server-only/envelope/get-envelope-by-id";
import { getTeamByUrl } from "@graffiti/lib/server-only/team/get-team";
import type { TDocumentAuditLog } from "@graffiti/lib/types/document-audit-logs";
import type { SessionUser } from "@graffiti/lib/types/session-user";
import { dataView, hasNestedSelection, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { and, eq } from "drizzle-orm";

import { requireViewer } from "../context";
import type { FateContext } from "../context";
import { fateType } from "../define";
import {
  envelopeContentDataView,
  fieldDataView,
  fieldSignatureDataView,
  toEnvelopeContentRecord,
  toFieldRecord,
} from "../envelope-editor/types";
import type {
  EnvelopeContent,
  EnvelopeContentRecord,
  Field,
  FieldRecord,
  FieldSignature,
  FieldSignatureRecord,
} from "../envelope-editor/types";
import { nullWhenNotFound } from "../errors";
import {
  envelopeRecordId,
  pageRecordId,
  parseEnvelopeRecordId,
  parsePageRecordId,
  ZDocumentAuditLogsPageFiltersSchema,
  ZDocumentsPageFiltersSchema,
  ZInboxCountFiltersSchema,
  ZInboxPageFiltersSchema,
} from "./record-ids";

/**
 * A recipient of an envelope, as the document page shows it. `authOptions` is JSON text.
 */
export type RecipientRecord = {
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

export const recipientDataView = dataView<RecipientRecord>("Recipient")({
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

export type Recipient = Entity<typeof recipientDataView, "Recipient">;

export type EnvelopeItemRecord = {
  id: string;
  envelopeId: string;
  title: string;
  order: number;
  documentDataId: string;
};

export const envelopeItemDataView = dataView<EnvelopeItemRecord>("EnvelopeItem")({
  id: true,
  envelopeId: true,
  title: true,
  order: true,
  documentDataId: true,
});

export type EnvelopeItem = Entity<typeof envelopeItemDataView, "EnvelopeItem">;

export type EnvelopeAttachmentRecord = {
  id: string;
  type: string;
  label: string;
  data: string;
};

export const envelopeAttachmentDataView = dataView<EnvelopeAttachmentRecord>("EnvelopeAttachment")({
  id: true,
  type: true,
  label: true,
  data: true,
});

export type EnvelopeAttachment = Entity<typeof envelopeAttachmentDataView, "EnvelopeAttachment">;

/**
 * An envelope as read in one team (`record-ids.ts`). `envelopeId` is its own id.
 */
export type EnvelopeRecord = {
  id: string;
  envelopeId: string;
  teamId: number;
  teamUrl: string;
  type: EnvelopeType;
  templateType: TemplateType;
  title: string;
  status: DocumentStatus;
  visibility: DocumentVisibility;
  source: DocumentSource;
  externalId: string | null;
  folderId: string | null;
  publicTitle: string;
  publicDescription: string;
  /**
   * JSON text.
   */
  authOptions: string;
  /**
   * JSON text: the envelope's settings (subject, message, signing order, ...).
   */
  documentMeta: string;
  userId: number;
  ownerName: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  deletedAt: string | null;
  recipients: Array<RecipientRecord>;
  envelopeItems: Array<EnvelopeItemRecord>;
  fields: Array<FieldRecord>;
  contents: Array<EnvelopeContentRecord>;
  /**
   * Loaded only when selected.
   */
  attachments: Array<EnvelopeAttachmentRecord>;
  /**
   * The inserted signatures of the envelope's signature fields. Loaded only when selected.
   */
  fieldSignatures: Array<FieldSignatureRecord>;
};

export const envelopeDataView = dataView<EnvelopeRecord>("Envelope")({
  id: true,
  envelopeId: true,
  teamId: true,
  teamUrl: true,
  type: true,
  templateType: true,
  title: true,
  status: true,
  visibility: true,
  source: true,
  externalId: true,
  folderId: true,
  publicTitle: true,
  publicDescription: true,
  authOptions: true,
  documentMeta: true,
  userId: true,
  ownerName: true,
  ownerEmail: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
  deletedAt: true,
  recipients: list(recipientDataView),
  envelopeItems: list(envelopeItemDataView),
  fields: list(fieldDataView),
  contents: list(envelopeContentDataView),
  attachments: list(envelopeAttachmentDataView),
  fieldSignatures: list(fieldSignatureDataView),
});

export type Envelope = Entity<
  typeof envelopeDataView,
  "Envelope",
  {
    recipients: Array<Recipient>;
    envelopeItems: Array<EnvelopeItem>;
    fields: Array<Field>;
    contents: Array<EnvelopeContent>;
    attachments: Array<EnvelopeAttachment>;
    fieldSignatures: Array<FieldSignature>;
  }
>;

/**
 * A row of the documents table or the inbox. Its recipients are JSON text, not `Recipient` records: a list masks
 * the tokens of recipients other than the viewer, and those blanks must not overwrite the tokens the document page
 * holds for the same recipients.
 */
export type DocumentRowRecord = {
  id: string;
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

export const documentRowDataView = dataView<DocumentRowRecord>("DocumentRow")({
  id: true,
  envelopeId: true,
  teamId: true,
  teamUrl: true,
  title: true,
  status: true,
  visibility: true,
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

export type DocumentRow = Entity<typeof documentRowDataView, "DocumentRow">;

/**
 * A page of a team's documents table, keyed by its filters. `stats` (the count per status tab) is JSON text.
 */
export type DocumentsPageRecord = {
  id: string;
  rows: Array<DocumentRowRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
  stats: string;
};

export const documentsPageDataView = dataView<DocumentsPageRecord>("DocumentsPage")({
  id: true,
  rows: list(documentRowDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  stats: true,
});

export type DocumentsPage = Entity<
  typeof documentsPageDataView,
  "DocumentsPage",
  { rows: Array<DocumentRow> }
>;

/**
 * A page of the documents sent to the viewer's email.
 */
export type InboxPageRecord = {
  id: string;
  rows: Array<DocumentRowRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const inboxPageDataView = dataView<InboxPageRecord>("InboxPage")({
  id: true,
  rows: list(documentRowDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type InboxPage = Entity<typeof inboxPageDataView, "InboxPage", { rows: Array<DocumentRow> }>;

export type InboxCountRecord = {
  id: string;
  count: number;
};

export const inboxCountDataView = dataView<InboxCountRecord>("InboxCount")({
  id: true,
  count: true,
});

export type InboxCount = Entity<typeof inboxCountDataView, "InboxCount">;

/**
 * One audit log entry. `data` is the entry's JSON text, which the browser parses back into its typed event.
 */
export type DocumentAuditLogRecord = {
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

export const documentAuditLogDataView = dataView<DocumentAuditLogRecord>("DocumentAuditLog")({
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

export type DocumentAuditLog = Entity<typeof documentAuditLogDataView, "DocumentAuditLog">;

export type DocumentAuditLogsPageRecord = {
  id: string;
  logs: Array<DocumentAuditLogRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
  nextCursor: string | null;
};

export const documentAuditLogsPageDataView = dataView<DocumentAuditLogsPageRecord>(
  "DocumentAuditLogsPage",
)({
  id: true,
  logs: list(documentAuditLogDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  nextCursor: true,
});

export type DocumentAuditLogsPage = Entity<
  typeof documentAuditLogsPageDataView,
  "DocumentAuditLogsPage",
  { logs: Array<DocumentAuditLog> }
>;

/**
 * Envelopes the viewer may read in the team named by the record id, through `getEnvelopeById`, the check tRPC's
 * `envelope.get` made. Anything else loads nothing.
 */
export const envelopeType = fateType<EnvelopeRecord>({
  view: envelopeDataView,
  byIds: async ({ ctx, ids, plan }) => {
    const viewer = requireViewer(ctx);
    const withAttachments = hasNestedSelection(plan.selectedPaths, "attachments");
    const withFieldSignatures = hasNestedSelection(plan.selectedPaths, "fieldSignatures");

    const envelopes = await Promise.all(
      ids.map(
        async (id) =>
          await loadEnvelopeRecord({
            viewer,
            id,
            withAttachments,
            withFieldSignatures,
          }),
      ),
    );

    return envelopes.filter((envelope) => envelope !== null);
  },
  root: {
    name: "envelope",
    id: async (ctx, args) => {
      if (typeof args?.teamUrl !== "string" || typeof args.id !== "string") {
        return null;
      }

      const teamId = await resolveTeamId(ctx, args.teamUrl);

      return teamId === null ? null : envelopeRecordId(teamId, args.id);
    },
  },
});

const recipientType = fateType<RecipientRecord>({
  view: recipientDataView,
  byIds: async () => [],
});

const envelopeItemType = fateType<EnvelopeItemRecord>({
  view: envelopeItemDataView,
  byIds: async () => [],
});

const envelopeAttachmentType = fateType<EnvelopeAttachmentRecord>({
  view: envelopeAttachmentDataView,
  byIds: async () => [],
});

const documentRowType = fateType<DocumentRowRecord>({
  view: documentRowDataView,
  byIds: async () => [],
});

const documentAuditLogType = fateType<DocumentAuditLogRecord>({
  view: documentAuditLogDataView,
  byIds: async () => [],
});

/**
 * A page of the team's documents with the count per status, as tRPC's `document.findDocumentsInternal` read it.
 * `findDocuments` and `getStats` check the viewer belongs to the team.
 */
const documentsPageType = fateType<DocumentsPageRecord>({
  view: documentsPageDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parsePageRecordId(ZDocumentsPageFiltersSchema, id);

        if (!filters) {
          return null;
        }

        const { teamId, query, page, perPage, status, period, senderIds, folderId } = filters;
        const includeAllFolders = folderId === undefined;

        const result = await Promise.all([
          getStats({
            userId: viewer.id,
            teamId,
            period,
            search: query,
            folderId,
            includeAllFolders,
            senderIds,
          }),
          findDocuments({
            userId: viewer.id,
            teamId,
            query,
            page,
            perPage,
            status,
            period,
            senderIds,
            folderId,
            includeAllFolders,
          }),
        ]).catch(nullWhenNotFound);

        if (!result) {
          return null;
        }

        const [stats, documents] = result;

        return {
          id,
          rows: documents.data.map((envelope) =>
            toDocumentRowRecord(envelopeRecordId(teamId, envelope.id), envelope),
          ),
          count: documents.count,
          currentPage: documents.currentPage,
          perPage: documents.perPage,
          totalPages: documents.totalPages,
          stats: JSON.stringify(stats),
        };
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: "documents",
    id: async (ctx, args) => {
      if (typeof args?.teamUrl !== "string") {
        return null;
      }

      const teamId = await resolveTeamId(ctx, args.teamUrl);

      if (teamId === null) {
        return null;
      }

      const { teamUrl: _teamUrl, ...filters } = args;

      return pageRecordId(ZDocumentsPageFiltersSchema, {
        ...filters,
        teamId,
      });
    },
  },
});

/**
 * A page of the documents sent to the viewer's email, excluding CC copies (tRPC's `document.inbox.find`).
 */
const inboxPageType = fateType<InboxPageRecord>({
  view: inboxPageDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parsePageRecordId(ZInboxPageFiltersSchema, id);

        if (!filters) {
          return null;
        }

        const result = await findInbox({
          userId: viewer.id,
          ...filters,
        });

        return {
          id,
          rows: result.data.map((envelope) =>
            toDocumentRowRecord(`inbox:${envelope.id}`, envelope),
          ),
          count: result.count,
          currentPage: result.currentPage,
          perPage: result.perPage,
          totalPages: result.totalPages,
        };
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: "inbox",
    id: (ctx, args) => {
      requireViewer(ctx);

      return pageRecordId(ZInboxPageFiltersSchema, args);
    },
  },
});

/**
 * How many inbox documents the viewer can still act on (tRPC's `document.inbox.getCount`). The id carries the
 * viewer, so one account's count is never read for another.
 */
const inboxCountType = fateType<InboxCountRecord>({
  view: inboxCountDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const counts = await Promise.all(
      ids.map(async (id) => {
        const separator = id.indexOf(":");

        if (separator < 0 || Number(id.slice(0, separator)) !== viewer.id) {
          return null;
        }

        const filters = parsePageRecordId(ZInboxCountFiltersSchema, id.slice(separator + 1));

        if (!filters) {
          return null;
        }

        return {
          id,
          count: await getInboxCount({
            userEmail: viewer.email,
            readStatus: filters.readStatus,
          }),
        };
      }),
    );

    return counts.filter((count) => count !== null);
  },
  root: {
    name: "inboxCount",
    id: (ctx, args) => `${requireViewer(ctx).id}:${pageRecordId(ZInboxCountFiltersSchema, args)}`,
  },
});

/**
 * A page of an envelope's audit log, as tRPC's `document.auditLog.find` read it; `findDocumentAuditLogs` checks the
 * envelope through `getEnvelopeWhere` in the named team.
 */
const documentAuditLogsPageType = fateType<DocumentAuditLogsPageRecord>({
  view: documentAuditLogsPageDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parsePageRecordId(ZDocumentAuditLogsPageFiltersSchema, id);

        if (!filters) {
          return null;
        }

        const {
          teamId,
          envelopeId,
          page,
          perPage,
          cursor,
          filterForRecentActivity,
          orderByColumn,
          orderByDirection,
        } = filters;

        const result = await findDocumentAuditLogs({
          userId: viewer.id,
          teamId,
          envelopeId,
          page,
          perPage,
          cursor,
          filterForRecentActivity,
          orderBy: orderByColumn
            ? {
                column: orderByColumn,
                direction: orderByDirection ?? "desc",
              }
            : undefined,
        }).catch(nullWhenNotFound);

        if (!result) {
          return null;
        }

        return {
          id,
          logs: result.data.map(toDocumentAuditLogRecord),
          count: result.count,
          currentPage: result.currentPage,
          perPage: result.perPage,
          totalPages: result.totalPages,
          nextCursor: result.nextCursor ?? null,
        };
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: "documentAuditLogs",
    id: async (ctx, args) => {
      if (typeof args?.teamUrl !== "string") {
        return null;
      }

      const teamId = await resolveTeamId(ctx, args.teamUrl);

      if (teamId === null) {
        return null;
      }

      const { teamUrl: _teamUrl, ...filters } = args;

      return pageRecordId(ZDocumentAuditLogsPageFiltersSchema, {
        ...filters,
        teamId,
      });
    },
  },
});

/**
 * The `Envelope` record a mutation answers with, read again after its write so every view of it updates. It reads
 * through `getEditorEnvelopeById`, the editor's read, which checks access as `getEnvelopeById` does.
 */
export const loadEnvelopeRecord = async ({
  viewer,
  id,
  withAttachments = false,
  withFieldSignatures = false,
}: {
  viewer: SessionUser;
  id: string;
  withAttachments?: boolean;
  withFieldSignatures?: boolean;
}): Promise<EnvelopeRecord | null> => {
  const parsed = parseEnvelopeRecordId(id);

  if (!parsed) {
    return null;
  }

  const { teamId, envelopeId } = parsed;

  const envelope = await getEditorEnvelopeById({
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    userId: viewer.id,
    teamId,
    type: null,
  }).catch(nullWhenNotFound);

  if (!envelope) {
    return null;
  }

  const attachments = withAttachments
    ? await findAttachmentsByEnvelopeId({
        envelopeId,
        teamId,
        userId: viewer.id,
      })
    : [];

  const fieldSignatures = withFieldSignatures
    ? await loadFieldSignatures({
        viewer,
        teamId,
        envelopeId,
      })
    : [];

  return {
    id,
    envelopeId: envelope.id,
    teamId: envelope.teamId,
    teamUrl: envelope.team.url,
    type: envelope.type,
    templateType: envelope.templateType,
    title: envelope.title,
    status: envelope.status,
    visibility: envelope.visibility,
    source: envelope.source,
    externalId: envelope.externalId,
    folderId: envelope.folderId,
    publicTitle: envelope.publicTitle,
    publicDescription: envelope.publicDescription,
    authOptions: JSON.stringify(envelope.authOptions ?? null),
    documentMeta: JSON.stringify(envelope.documentMeta),
    userId: envelope.userId,
    ownerName: envelope.user.name,
    ownerEmail: envelope.user.email,
    createdAt: envelope.createdAt.toISOString(),
    updatedAt: envelope.updatedAt.toISOString(),
    completedAt: toIso(envelope.completedAt),
    deletedAt: toIso(envelope.deletedAt),
    recipients: envelope.recipients.map(toRecipientRecord),
    envelopeItems: envelope.envelopeItems.map(toEnvelopeItemRecord),
    fields: envelope.fields.map(toFieldRecord),
    contents: envelope.contents.map(toEnvelopeContentRecord),
    attachments: attachments.map(toEnvelopeAttachmentRecord),
    fieldSignatures,
  };
};

/**
 * The signatures inserted into the envelope's signature fields, read through `getEnvelopeWhere`.
 */
const loadFieldSignatures = async ({
  viewer,
  teamId,
  envelopeId,
}: {
  viewer: SessionUser;
  teamId: number;
  envelopeId: string;
}): Promise<Array<FieldSignatureRecord>> => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    type: null,
    userId: viewer.id,
    teamId,
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    with: {
      fields: {
        where: and(eq(fieldsTable.inserted, true), eq(fieldsTable.type, FieldType.SIGNATURE)),
        with: {
          signature: true,
        },
      },
    },
  });

  if (!envelope) {
    return [];
  }

  return envelope.fields.map((field) => ({
    id: field.id,
    signatureImageAsBase64: field.signature?.signatureImageAsBase64 ?? null,
    typedSignature: field.signature?.typedSignature ?? null,
  }));
};

export const toEnvelopeAttachmentRecord = (row: {
  id: string;
  type: string;
  label: string;
  data: string;
}): EnvelopeAttachmentRecord => ({
  id: row.id,
  type: row.type,
  label: row.label,
  data: row.data,
});

const resolveTeamId = async (ctx: FateContext, teamUrl: string): Promise<number | null> => {
  const team = await getTeamByUrl({
    userId: requireViewer(ctx).id,
    teamUrl,
  }).catch(nullWhenNotFound);

  return team ? team.id : null;
};

const toIso = (date: Date | null) => (date ? date.toISOString() : null);

type RecipientLiteRow = Pick<
  RecipientRow,
  | "id"
  | "envelopeId"
  | "email"
  | "name"
  | "role"
  | "token"
  | "readStatus"
  | "signingStatus"
  | "sendStatus"
  | "signingOrder"
  | "rejectionReason"
  | "authOptions"
  | "signedAt"
  | "expiresAt"
  | "expirationNotifiedAt"
  | "documentDeletedAt"
>;

export const toRecipientRecord = (row: RecipientLiteRow): RecipientRecord => ({
  id: row.id,
  envelopeId: row.envelopeId,
  email: row.email,
  name: row.name,
  role: row.role,
  token: row.token,
  readStatus: row.readStatus,
  signingStatus: row.signingStatus,
  sendStatus: row.sendStatus,
  signingOrder: row.signingOrder,
  rejectionReason: row.rejectionReason,
  authOptions: JSON.stringify(row.authOptions ?? null),
  signedAt: toIso(row.signedAt),
  expiresAt: toIso(row.expiresAt),
  expirationNotifiedAt: toIso(row.expirationNotifiedAt),
  documentDeletedAt: toIso(row.documentDeletedAt),
});

export const toEnvelopeItemRecord = (row: EnvelopeItemRow): EnvelopeItemRecord => ({
  id: row.id,
  envelopeId: row.envelopeId,
  title: row.title,
  order: row.order,
  documentDataId: row.documentDataId,
});

type DocumentRowSource = {
  id: string;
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
    name: string | null;
    email: string;
  };
  team: {
    url: string;
  };
  recipients: Array<RecipientLiteRow>;
};

const toDocumentRowRecord = (id: string, envelope: DocumentRowSource): DocumentRowRecord => ({
  id,
  envelopeId: envelope.id,
  teamId: envelope.teamId,
  teamUrl: envelope.team.url,
  title: envelope.title,
  status: envelope.status,
  visibility: envelope.visibility,
  source: envelope.source,
  externalId: envelope.externalId,
  folderId: envelope.folderId,
  userId: envelope.userId,
  ownerName: envelope.user.name ?? "",
  ownerEmail: envelope.user.email,
  createdAt: envelope.createdAt.toISOString(),
  updatedAt: envelope.updatedAt.toISOString(),
  completedAt: toIso(envelope.completedAt),
  deletedAt: toIso(envelope.deletedAt),
  recipients: JSON.stringify(envelope.recipients.map(toRecipientRecord)),
});

const toDocumentAuditLogRecord = (log: TDocumentAuditLog): DocumentAuditLogRecord => ({
  id: log.id,
  envelopeId: log.envelopeId ?? null,
  type: log.type,
  data: JSON.stringify(log.data),
  name: log.name ?? null,
  email: log.email ?? null,
  userId: log.userId ?? null,
  userAgent: log.userAgent ?? null,
  ipAddress: log.ipAddress ?? null,
  createdAt: log.createdAt.toISOString(),
});

export default [
  envelopeType,
  recipientType,
  envelopeItemType,
  envelopeAttachmentType,
  documentRowType,
  documentsPageType,
  inboxPageType,
  inboxCountType,
  documentAuditLogType,
  documentAuditLogsPageType,
];
