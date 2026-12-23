import { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import { useRouter } from "@void/react";
import { useLayoutEffect, useRef } from "react";

import { toHref } from "~/client/url/href";

import { DOCUMENT_SORT_KEYS, SORT_DIRECTIONS } from "../document-sort";
import type { DocumentSortKey, SortDirection } from "../document-sort";

export const DOCUMENTS_PERIOD_VALUES = ["7d", "14d", "30d"] as const;

type DocumentsPeriod = (typeof DOCUMENTS_PERIOD_VALUES)[number];

export type DocumentsSearchParams = {
  status: ExtendedDocumentStatus | null;
  period: DocumentsPeriod | null;
  senderIds: Array<number> | null;
  page: number | null;
  perPage: number | null;
  query: string | null;
  sortBy: DocumentSortKey | null;
  sortDirection: SortDirection | null;
};

const parseInteger = (value: string | null) => {
  if (value === null || !/^-?\d+$/.test(value)) {
    return null;
  }

  return Number.parseInt(value, 10);
};

/**
 * Reads the documents page URL state. A value that does not parse (an unknown status, a non-numeric
 * page) is treated as absent, so a hand-edited URL never reaches the query.
 */
export const parseDocumentsSearchParams = (
  searchParams: URLSearchParams,
): DocumentsSearchParams => {
  const status = searchParams.get("status");
  const period = searchParams.get("period");
  const senderIds = searchParams.get("senderIds");
  const sortBy = searchParams.get("sortBy");
  const sortDirection = searchParams.get("sortDirection");

  const parsedSenderIds = (senderIds ?? "")
    .split(",")
    .map((value) => parseInteger(value))
    .filter((value): value is number => value !== null);

  return {
    status: Object.values(ExtendedDocumentStatus).find((value) => value === status) ?? null,
    period: DOCUMENTS_PERIOD_VALUES.find((value) => value === period) ?? null,
    senderIds: parsedSenderIds.length > 0 ? parsedSenderIds : null,
    page: parseInteger(searchParams.get("page")),
    perPage: parseInteger(searchParams.get("perPage")),
    query: searchParams.get("query") || null,
    sortBy: DOCUMENT_SORT_KEYS.find((value) => value === sortBy) ?? null,
    sortDirection: SORT_DIRECTIONS.find((value) => value === sortDirection) ?? null,
  };
};

/**
 * Applies a partial update to a query string. `null` removes a key; the other keys are kept as they are.
 */
export const applyDocumentsSearchParams = (
  current: URLSearchParams,
  update: Partial<DocumentsSearchParams>,
): URLSearchParams => {
  const next = new URLSearchParams(current);

  for (const [key, value] of Object.entries(update)) {
    if (value === null || value === undefined || (Array.isArray(value) && value.length === 0)) {
      next.delete(key);
      continue;
    }

    next.set(key, Array.isArray(value) ? value.join(",") : String(value));
  }

  return next;
};

/**
 * The documents page URL state. The setter pushes a new history entry, and reads the live
 * `window.location.search` so two updates in one tick do not overwrite each other.
 */
export const useDocumentsSearchParams = () => {
  const router = useRouter();
  const routerRef = useRef(router);

  useLayoutEffect(() => {
    routerRef.current = router;
  });

  const queryString = router.query.toString();

  const params = parseDocumentsSearchParams(new URLSearchParams(queryString));

  const setParams = (update: Partial<DocumentsSearchParams>) => {
    const next = applyDocumentsSearchParams(
      new URLSearchParams(window.location.search),
      update,
    ).toString();

    return routerRef.current.visit(toHref(`${routerRef.current.path}${next ? `?${next}` : ""}`));
  };

  return [params, setParams] as const;
};
