import { useRef, useState } from "react";

import { useSearchParams } from "./use-search-params";

/** What's picked in a filter, kept in the address as `param` with commas between. */
export const usePickedParam = (param: string) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const linked = searchParams.get(param)?.split(",") ?? [];
  // The address only changes once its page has loaded, and the next pick can come before that. Not `useOptimistic`:
  // its transition would wait for the visit, which waits for a render that the transition holds back.
  const [unsaved, setUnsaved] = useState<ReadonlyArray<string> | null>(null);
  const lastChange = useRef<ReadonlyArray<string> | null>(null);

  const pick = async (values: ReadonlyArray<string>) => {
    lastChange.current = values;
    setUnsaved(values);

    try {
      await setSearchParams(
        (params) => {
          params.delete(param);

          if (values.length > 0) {
            params.set(param, values.join(","));
          }

          return params;
        },
        { preserveScroll: true },
      );
    } finally {
      if (lastChange.current === values) {
        setUnsaved(null);
      }
    }
  };

  return [unsaved ?? linked, pick] as const;
};
