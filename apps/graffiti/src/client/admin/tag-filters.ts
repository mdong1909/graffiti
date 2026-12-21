import { ZAdminTagTypeSchema } from '@graffiti/lib/types/admin-tags';
import {
  ZAdminTagOrderByColumnSchema,
  ZAdminTagOrderByDirectionSchema,
  ZAdminTagSourceSchema,
  ZAdminTagSubjectTypeSchema,
} from '@graffiti/lib/types/admin/tags';
import { ZUrlSearchParamsSchema } from '@graffiti/lib/types/search-params';

import type { UrlFilterValues } from '../use-url-filters';
import { urlInteger, urlLiteral, urlString } from '../use-url-filters';
import type { TAdminTagsFilters } from './rules-views';

// Literal parsers drop unknown values, so a hand-edited URL falls back to the defaults.
export const ADMIN_TAGS_URL_FILTERS = {
  query: urlString,
  type: urlLiteral(ZAdminTagTypeSchema.options),
  subjectType: urlLiteral(ZAdminTagSubjectTypeSchema.options),
  source: urlLiteral(ZAdminTagSourceSchema.options),
  orderByColumn: urlLiteral(ZAdminTagOrderByColumnSchema.options),
  orderByDirection: urlLiteral(ZAdminTagOrderByDirectionSchema.options),
  page: urlInteger,
  perPage: urlInteger,
};

export const DEFAULT_ADMIN_TAGS_ORDER_BY_COLUMN = 'createdAt';
export const DEFAULT_ADMIN_TAGS_ORDER_BY_DIRECTION = 'desc';

/**
 * The tags table's request filters from its URL filters: the same for the loader that prefetches the first page
 * and the table that reads it.
 */
export const toAdminTagsFilters = (filters: UrlFilterValues<typeof ADMIN_TAGS_URL_FILTERS>): TAdminTagsFilters => {
  const { page, perPage } = ZUrlSearchParamsSchema.parse({
    page: filters.page ?? undefined,
    perPage: filters.perPage ?? undefined,
  });

  return {
    query: filters.query || undefined,
    type: filters.type ?? undefined,
    subjectType: filters.subjectType ?? undefined,
    source: filters.source ?? undefined,
    orderByColumn: filters.orderByColumn ?? DEFAULT_ADMIN_TAGS_ORDER_BY_COLUMN,
    orderByDirection: filters.orderByDirection ?? DEFAULT_ADMIN_TAGS_ORDER_BY_DIRECTION,
    page,
    perPage,
  };
};
