import { useEffect, useRef, useState } from 'react';

import { useSearchParams } from './use-search-params';

export type UrlParser<T> = {
  parse(raw: string | null): T;
  /** `null` removes the param from the URL. */
  serialize(value: T): string | null;
};

type UrlParsers = Record<string, UrlParser<unknown>>;

export type UrlFilterValues<TParsers extends UrlParsers> = {
  [K in keyof TParsers]: TParsers[K] extends UrlParser<infer TValue> ? TValue : never;
};

type UrlFilterUpdateOptions = {
  history?: 'push' | 'replace';
  /** Wait this long before touching the URL, for text inputs. The values update at once. */
  debounceMs?: number;
};

export const urlString: UrlParser<string> = {
  parse: (raw) => raw ?? '',
  serialize: (value) => (value === '' ? null : value),
};

export const urlOptionalString: UrlParser<string | null> = {
  parse: (raw) => (raw === null || raw === '' ? null : raw),
  serialize: (value) => value,
};

export const urlInteger: UrlParser<number | null> = {
  parse: (raw) => {
    if (raw === null || raw === '') {
      return null;
    }

    const value = Number(raw);

    return Number.isInteger(value) ? value : null;
  },
  serialize: (value) => (value === null ? null : String(value)),
};

export const urlBoolean: UrlParser<boolean> = {
  parse: (raw) => raw === 'true',
  serialize: (value) => (value ? 'true' : null),
};

/**
 * Unknown values parse to `null`, so a hand-edited URL falls back to the default.
 */
export const urlLiteral = <TValue extends string>(options: ReadonlyArray<TValue>): UrlParser<TValue | null> => ({
  parse: (raw) => options.find((option) => option === raw) ?? null,
  serialize: (value) => value,
});

export const parseUrlFilters = <TParsers extends UrlParsers>(
  parsers: TParsers,
  searchParams: URLSearchParams,
): UrlFilterValues<TParsers> => {
  const entries = Object.entries(parsers).map(([key, parser]) => [key, parser.parse(searchParams.get(key))]);

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- each entry comes from its own parser
  return Object.fromEntries(entries) as UrlFilterValues<TParsers>;
};

/**
 * A copy of `current` with the given filters written or removed. Params the parsers do not know
 * about are kept.
 */
export const applyUrlFilters = <TParsers extends UrlParsers>(
  parsers: TParsers,
  current: URLSearchParams,
  updates: Partial<UrlFilterValues<TParsers>>,
): URLSearchParams => {
  const next = new URLSearchParams(current);

  for (const [key, value] of Object.entries(updates)) {
    const serialized = parsers[key]?.serialize(value) ?? null;

    if (serialized === null) {
      next.delete(key);
    } else {
      next.set(key, serialized);
    }
  }

  return next;
};

/**
 * URL-backed filters, with the values held locally. The values update at once and
 * the URL follows, so a text input stays responsive while the page's query string catches up.
 */
export const useUrlFilters = <TParsers extends UrlParsers>(parsers: TParsers) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQuery = searchParams.toString();

  const [values, setValues] = useState(() => parseUrlFilters(parsers, searchParams));

  const lastPushedQuery = useRef<string | null>(null);
  const pendingUpdates = useRef<Partial<UrlFilterValues<TParsers>>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (lastPushedQuery.current === urlQuery) {
      lastPushedQuery.current = null;

      return;
    }

    setValues(parseUrlFilters(parsers, new URLSearchParams(urlQuery)));
  }, [urlQuery]);

  useEffect(() => {
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, []);

  const update = (updates: Partial<UrlFilterValues<TParsers>>, options: UrlFilterUpdateOptions = {}) => {
    setValues((previous) => ({ ...previous, ...updates }));

    pendingUpdates.current = { ...pendingUpdates.current, ...updates };

    if (timer.current) {
      clearTimeout(timer.current);
    }

    const flush = () => {
      // Read the live URL: the router's query can lag behind a push that has not landed yet.
      const next = applyUrlFilters(parsers, new URLSearchParams(window.location.search), pendingUpdates.current);

      pendingUpdates.current = {};
      timer.current = null;
      lastPushedQuery.current = next.toString();

      void setSearchParams(next, { replace: options.history === 'replace' });
    };

    if (options.debounceMs) {
      timer.current = setTimeout(flush, options.debounceMs);

      return;
    }

    flush();
  };

  return [values, update] as const;
};
