import { useEffect, useState } from "react";

import { searchDocuments } from "./envelope-files";

type DocumentSearchResults = Awaited<ReturnType<typeof searchDocuments>>;

/**
 * The command menu's document search. Keeps the last results while the next query loads, and drops an answer that
 * arrives after a newer query was asked.
 */
export const useDocumentSearch = ({ query, enabled }: { query: string; enabled: boolean }) => {
  const [data, setData] = useState<DocumentSearchResults | undefined>(undefined);
  const [isFetching, setIsFetching] = useState(false);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setIsFetching(false);
      return;
    }

    const controller = new AbortController();

    setIsFetching(true);

    searchDocuments(query, controller.signal)
      .then((results) => {
        setData(results);
        setIsError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setIsError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsFetching(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [query, enabled]);

  return {
    data,
    isFetching,
    isError,
  };
};
