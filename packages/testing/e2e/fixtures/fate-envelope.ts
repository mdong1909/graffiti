import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { APIRequestContext, Page } from "@playwright/test";

import type { FateResult } from "./fate";
import { callFate } from "./fate";

/**
 * The library's `AppError` code of a refused fate call, or fate's own code (`UNAUTHORIZED`, `BAD_REQUEST`, an HTTP
 * status) when the refusal carries none. `null` for an answer.
 */
export const fateErrorCode = (result: FateResult): string | null => {
  if (result.ok) {
    return null;
  }

  return AppError.parseFromJSON(result.error.issues?.appError)?.code ?? result.error.code;
};

/**
 * The records of a list field as fate answers it (`{ items: [{ node }] }`).
 */
const fateListNodes = <T>(list: unknown): Array<T> => {
  if (!list || typeof list !== "object" || !("items" in list) || !Array.isArray(list.items)) {
    return [];
  }

  return list.items.map((item: { node: T }) => item.node);
};

export type FateDocumentRow = {
  envelopeId: string;
  title: string;
  status: string;
  recipients: Array<{ email: string; token: string }>;
};

const DOCUMENT_ROW_SELECT = ["rows.envelopeId", "rows.title", "rows.status", "rows.recipients"];

type RawDocumentRow = Omit<FateDocumentRow, "recipients"> & { recipients: string };

const toDocumentRows = (rows: unknown): Array<FateDocumentRow> =>
  fateListNodes<RawDocumentRow>(rows).map((row) => ({
    ...row,
    recipients: JSON.parse(row.recipients) as FateDocumentRow["recipients"],
  }));

/**
 * The `inbox` root: the documents the signed-in user received, paged and filtered as the input says.
 */
export const fateInbox = async (api: APIRequestContext | Page, args: Record<string, unknown>) => {
  const result = await callFate(api, {
    kind: "query",
    name: "inbox",
    args,
    select: ["count", ...DOCUMENT_ROW_SELECT],
  });

  const page = result.ok ? (result.data as { count: number; rows: unknown } | null) : null;

  return {
    result,
    data: page
      ? {
          count: page.count,
          data: toDocumentRows(page.rows),
        }
      : null,
  };
};

/**
 * The `documents` root: a page of the team's documents table, as `teamUrl` and the filters pick it.
 */
export const fateDocuments = async (
  api: APIRequestContext | Page,
  args: Record<string, unknown>,
) => {
  const result = await callFate(api, {
    kind: "query",
    name: "documents",
    args,
    select: ["count", "stats", ...DOCUMENT_ROW_SELECT],
  });

  const page = result.ok
    ? (result.data as { count: number; stats: string; rows: unknown } | null)
    : null;

  return {
    result,
    data: page
      ? {
          count: page.count,
          stats: JSON.parse(page.stats) as Record<string, number>,
          data: toDocumentRows(page.rows),
        }
      : null,
  };
};

/**
 * The `envelope` root: one envelope as the signed-in user reads it in the team at `teamUrl`, or `null`.
 */
export const fateEnvelope = async (
  api: APIRequestContext | Page,
  { teamUrl, envelopeId }: { teamUrl: string; envelopeId: string },
) => {
  const result = await callFate(api, {
    kind: "query",
    name: "envelope",
    args: {
      teamUrl,
      id: envelopeId,
    },
    select: [
      "envelopeId",
      "title",
      "status",
      "visibility",
      "attachments.id",
      "attachments.label",
      "attachments.data",
    ],
  });

  const envelope = result.ok
    ? (result.data as {
        envelopeId: string;
        title: string;
        status: string;
        visibility: string;
        attachments: unknown;
      } | null)
    : null;

  return {
    result,
    envelope: envelope
      ? {
          ...envelope,
          attachments: fateListNodes<{ id: string; label: string; data: string }>(
            envelope.attachments,
          ),
        }
      : null,
  };
};
