import { FieldType } from "@graffiti/shared/records/enums.ts";
import type {
  DocumentStatus,
  ReadStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type {
  EnvelopeItem as EnvelopeItemRow,
  Recipient as RecipientRow,
} from "@graffiti/shared/records/rows.ts";
import type { TDocumentAuditLog } from "@graffiti/shared/types/document-audit-logs.ts";
import type { SessionUser } from "@graffiti/shared/types/session-user.ts";
import { dataView, hasNestedSelection, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes as envelopesTable, fields as fieldsTable } from "../../../../db/schema/index";
import { requireViewer } from "../../../server/fate/context";
import type { FateContext } from "../../../server/fate/context";
import { fateType } from "../../../server/fate/define";
import { nullWhenNotFound } from "../../../server/fate/errors";
import { fieldDataView, fieldSignatureDataView, toFieldRecord } from "../editor/fate.server";
import type {
  Field,
  FieldRecord,
  FieldSignature,
  FieldSignatureRecord,
} from "../editor/fate.server";
import { findPendingSignatures, hasSignerLeft } from "../signing/find-left-signers.server";
import { findDocumentAuditLogs } from "./find-document-audit-logs.server";
import { getEditorEnvelopeById } from "./get-editor-envelope-by-id.server";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";
import {
  envelopeRecordId,
  pageRecordId,
  parseEnvelopeRecordId,
  parsePageRecordId,
  ZDocumentAuditLogsPageFiltersSchema,
} from "./record-ids.server";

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
  documentDataId: string;
};

export const envelopeItemDataView = dataView<EnvelopeItemRecord>("EnvelopeItem")({
  id: true,
  envelopeId: true,
  title: true,
  documentDataId: true,
});

export type EnvelopeItem = Entity<typeof envelopeItemDataView, "EnvelopeItem">;

/**
 * An envelope as read in one team (`record-ids.ts`). `envelopeId` is its own id.
 */
export type EnvelopeRecord = {
  id: string;
  envelopeId: string;
  /** The file it asks signatures for. */
  fileId: string;
  teamId: number;
  title: string;
  status: DocumentStatus;
  /**
   * JSON text.
   */
  authOptions: string;
  /**
   * JSON text: the envelope's settings (message, signing order, ...).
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
  /**
   * JSON text: the ids of the recipients who still have to act and whose account is switched off.
   */
  leftRecipientIds: string;
  envelopeItems: Array<EnvelopeItemRecord>;
  fields: Array<FieldRecord>;
  /**
   * The inserted signatures of the envelope's signature fields. Loaded only when selected.
   */
  fieldSignatures: Array<FieldSignatureRecord>;
};

export const envelopeDataView = dataView<EnvelopeRecord>("Envelope")({
  id: true,
  envelopeId: true,
  fileId: true,
  teamId: true,
  title: true,
  status: true,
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
  leftRecipientIds: true,
  envelopeItems: list(envelopeItemDataView),
  fields: list(fieldDataView),
  fieldSignatures: list(fieldSignatureDataView),
});

export type Envelope = Entity<
  typeof envelopeDataView,
  "Envelope",
  {
    recipients: Array<Recipient>;
    envelopeItems: Array<EnvelopeItem>;
    fields: Array<Field>;
    fieldSignatures: Array<FieldSignature>;
  }
>;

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
    const withFieldSignatures = hasNestedSelection(plan.selectedPaths, "fieldSignatures");

    const envelopes = await Promise.all(
      ids.map(
        async (id) =>
          await loadEnvelopeRecord({
            viewer,
            id,
            withFieldSignatures,
          }),
      ),
    );

    return envelopes.filter((envelope) => envelope !== null);
  },
  root: {
    name: "envelope",
    id: async (ctx, args) => {
      if (typeof args?.id !== "string") {
        return null;
      }

      const teamId = await getViewerTeamId(ctx);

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

const documentAuditLogType = fateType<DocumentAuditLogRecord>({
  view: documentAuditLogDataView,
  byIds: async () => [],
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
      const teamId = await getViewerTeamId(ctx);

      if (teamId === null) {
        return null;
      }

      return pageRecordId(ZDocumentAuditLogsPageFiltersSchema, {
        ...args,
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
  withFieldSignatures = false,
}: {
  viewer: SessionUser;
  id: string;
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
    userEmail: viewer.email,
    teamId,
  }).catch(nullWhenNotFound);

  if (!envelope) {
    return null;
  }

  const fieldSignatures = withFieldSignatures
    ? await loadFieldSignatures({
        viewer,
        teamId,
        envelopeId,
      })
    : [];

  const leftSignatures = await findPendingSignatures(
    db,
    and(eq(envelopesTable.id, envelope.id), hasSignerLeft()),
  );

  return {
    id,
    envelopeId: envelope.id,
    fileId: envelope.envelopeItems[0].fileId,
    teamId: envelope.teamId,
    title: envelope.title,
    status: envelope.status,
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
    leftRecipientIds: JSON.stringify(leftSignatures.map(({ recipientId }) => recipientId)),
    envelopeItems: envelope.envelopeItems.map(toEnvelopeItemRecord),
    fields: envelope.fields.map(toFieldRecord),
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
    userId: viewer.id,
    teamId,
    permission: "esignature.view",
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

/**
 * The team a root is read in: the one the viewer works in, whatever the request says.
 */
const getViewerTeamId = async (ctx: FateContext): Promise<number | null> => {
  requireViewer(ctx);

  const membership = await ctx.getMembership();

  return membership?.teamId ?? null;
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
  documentDataId: row.documentDataId,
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
  documentAuditLogType,
  documentAuditLogsPageType,
];
