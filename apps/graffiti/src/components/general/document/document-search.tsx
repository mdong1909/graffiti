import { useDebouncedValue } from "@graffiti/client/hooks/use-debounced-value.ts";
import { Input } from "@graffiti/ui/primitives/input";
import { useEffect, useState } from "react";

import { useDocumentsSearchParams } from "~/utils/documents-search-params";

export const DocumentSearch = () => {
  const [{ query }, setSearchParams] = useDocumentsSearchParams();

  const [searchTerm, setSearchTerm] = useState(query ?? "");
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 500);

  useEffect(() => {
    if (debouncedSearchTerm !== (query ?? "")) {
      // Reset pagination so a new search never lands on an empty page.
      void setSearchParams({
        query: debouncedSearchTerm || null,
        page: null,
      });
    }
  }, [debouncedSearchTerm, query, setSearchParams]);

  return (
    <Input
      type="search"
      placeholder="Search documents..."
      value={searchTerm}
      onChange={(e) => setSearchTerm(e.target.value)}
    />
  );
};
