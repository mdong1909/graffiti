import { useDebouncedValue } from '@graffiti/lib/client-only/hooks/use-debounced-value';
import { useEffect, useState } from 'react';

import { useUpdateSearchParams } from './use-update-search-params';

/**
 * A text input that mirrors one query parameter: typing is instant, the URL (and so the page's data)
 * follows after `delay` milliseconds.
 */
export const useQueryInput = (key: string, delay = 500) => {
  const updateSearchParams = useUpdateSearchParams();

  const [value, setValue] = useState(() => {
    if (typeof window === 'undefined') {
      return '';
    }

    return new URLSearchParams(window.location.search).get(key) ?? '';
  });

  const debouncedValue = useDebouncedValue(value, delay);

  useEffect(() => {
    const current = new URLSearchParams(window.location.search).get(key) ?? '';

    if (current === debouncedValue) {
      return;
    }

    updateSearchParams({ [key]: debouncedValue || null });
  }, [debouncedValue]);

  return [value, setValue] as const;
};
