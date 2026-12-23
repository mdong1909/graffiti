import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus, ReadStatus } from "@graffiti/shared/records/enums.ts";
import { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import { z } from "zod";

import { DOCUMENT_SORT_KEYS, SORT_DIRECTIONS } from "./document-sort";

/**
 * An envelope is read in the team the viewer has open, as tRPC read it with the `x-team-id` header: the library's
 * access check (the viewer's role) depends on that team. So an `Envelope` record is keyed by both.
 */
export const envelopeRecordId = (teamId: number, envelopeId: string) => `${teamId}:${envelopeId}`;

export const parseEnvelopeRecordId = (
  id: string,
): { teamId: number; envelopeId: string } | null => {
  const separator = id.indexOf(":");

  if (separator < 1) {
    return null;
  }

  const teamId = Number(id.slice(0, separator));
  const envelopeId = id.slice(separator + 1);

  if (!Number.isInteger(teamId) || teamId < 1 || envelopeId.length === 0) {
    return null;
  }

  return {
    teamId,
    envelopeId,
  };
};

const ZPageSchema = z.number().int().min(1).optional();
const ZPerPageSchema = z.number().int().min(1).max(100).optional();

export const ZDocumentsPageFiltersSchema = z.object({
  teamId: z.number().int(),
  query: z.string().optional(),
  page: ZPageSchema,
  perPage: ZPerPageSchema,
  status: z.nativeEnum(ExtendedDocumentStatus).optional(),
  period: z.enum(["7d", "14d", "30d"]).optional(),
  senderIds: z.array(z.number().int()).optional(),
  folderId: z.string().optional(),
  sortBy: z.enum(DOCUMENT_SORT_KEYS).optional(),
  sortDirection: z.enum(SORT_DIRECTIONS).optional(),
});

/**
 * The statuses the inbox filters by: every status but draft, which recipients must never see.
 */
const INBOX_STATUSES = [
  DocumentStatus.PENDING,
  DocumentStatus.COMPLETED,
  DocumentStatus.REJECTED,
  DocumentStatus.CANCELLED,
] as const;

export const ZInboxPageFiltersSchema = z.object({
  query: z.string().optional(),
  page: ZPageSchema,
  perPage: ZPerPageSchema,
  status: z.enum(INBOX_STATUSES).optional(),
});

export const ZInboxCountFiltersSchema = z.object({
  readStatus: z.nativeEnum(ReadStatus).optional(),
});

export const ZDocumentAuditLogsPageFiltersSchema = z.object({
  teamId: z.number().int(),
  envelopeId: z.string(),
  page: ZPageSchema,
  perPage: ZPerPageSchema,
  cursor: z.string().optional(),
  filterForRecentActivity: z.boolean().optional(),
  orderByColumn: z.enum(["createdAt", "type"]).optional(),
  orderByDirection: z.enum(["asc", "desc"]).optional(),
});

/**
 * The id of a paged record: its filters, parsed, in a fixed key order, so the same page asked for twice is one
 * record and loading it by id needs nothing else. Filters that do not parse are refused, as tRPC refused input
 * that failed its schema.
 */
export const pageRecordId = <Schema extends z.ZodObject>(schema: Schema, args: unknown): string => {
  const parsed = schema.safeParse(args ?? {});

  if (!parsed.success) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: parsed.error.message,
    });
  }

  const entries = Object.entries(parsed.data)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));

  return JSON.stringify(Object.fromEntries(entries));
};

export const parsePageRecordId = <Schema extends z.ZodObject>(
  schema: Schema,
  id: string,
): z.infer<Schema> | null => {
  try {
    const parsed = schema.safeParse(JSON.parse(id));

    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};
