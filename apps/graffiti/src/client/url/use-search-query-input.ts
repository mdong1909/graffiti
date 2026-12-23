import { useDebouncedValue } from "@graffiti/client/hooks/use-debounced-value.ts";
import { useEffect, useEffectEvent, useState } from "react";

import { useSearchParams } from "./use-search-params";
import { useUpdateSearchParams } from "./use-update-search-params";

/**
 * Value and setter for a search box that mirrors the `query` URL parameter. The URL updates 500ms after the
 * last keystroke so the table below it does not refetch on every key.
 */
export const useSearchQueryInput = () => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const [value, setValue] = useState(() => searchParams.get("query") ?? "");
  const debouncedValue = useDebouncedValue(value, 500);

  const pushQuery = useEffectEvent(() => {
    if (debouncedValue === (new URLSearchParams(window.location.search).get("query") ?? "")) {
      return;
    }

    updateSearchParams({
      query: debouncedValue || null,
      page: null,
    });
  });

  useEffect(() => {
    pushQuery();
  }, [debouncedValue]);

  return [value, setValue] as const;
};
