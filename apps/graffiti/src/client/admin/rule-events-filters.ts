import { ADMIN_RULE_MODES, ADMIN_RULE_TRIGGERS } from '@graffiti/lib/constants/admin-rules';
import { ZAdminRuleMatchPeriodSchema } from '@graffiti/lib/types/admin/rules';

import type { UrlFilterValues } from '../use-url-filters';
import { urlBoolean, urlInteger, urlLiteral, urlOptionalString, urlString } from '../use-url-filters';
import type { TAdminRuleMatchesFilters } from './rules-views';

export const ADMIN_RULE_EVENTS_URL_FILTERS = {
  mode: urlLiteral(ADMIN_RULE_MODES),
  trigger: urlLiteral(ADMIN_RULE_TRIGGERS),
  query: urlString,
  ruleId: urlOptionalString,
  period: urlLiteral(ZAdminRuleMatchPeriodSchema.options),
  blockedOnly: urlBoolean,
  page: urlInteger,
  perPage: urlInteger,
};

/**
 * The rule events table's request filters from its URL filters: the same for the loader that prefetches the
 * first page and the table that reads it.
 */
export const toAdminRuleEventsFilters = (
  filters: UrlFilterValues<typeof ADMIN_RULE_EVENTS_URL_FILTERS>,
): TAdminRuleMatchesFilters => ({
  query: filters.query || undefined,
  ruleId: filters.ruleId ?? undefined,
  trigger: filters.trigger ?? undefined,
  mode: filters.mode ?? undefined,
  period: filters.period ?? undefined,
  blockedOnly: filters.blockedOnly || undefined,
  page: filters.page ?? 1,
  perPage: filters.perPage ?? 20,
});
