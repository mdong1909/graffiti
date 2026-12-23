/** What the documents list can be sorted by, each the `key` of its column. */
export const DOCUMENT_SORT_KEYS = ["title", "status", "recipients", "sender", "createdAt"] as const;

export type DocumentSortKey = (typeof DOCUMENT_SORT_KEYS)[number];

export const SORT_DIRECTIONS = ["asc", "desc"] as const;

export type SortDirection = (typeof SORT_DIRECTIONS)[number];

export const DEFAULT_DOCUMENT_SORT: DocumentSortKey = "createdAt";

export const DEFAULT_SORT_DIRECTION: SortDirection = "desc";
