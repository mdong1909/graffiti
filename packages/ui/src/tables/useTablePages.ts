import { clampPage, getPageAfterResize } from "@graffiti/shared/table/rows.ts";
import { useState } from "react";

/** Which page of a list is shown, for a list that's all in the browser. Spread it on `TablePages`. */
export const useTablePages = (total: number) => {
  const [asked, setAsked] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const page = clampPage(asked, perPage, total);

  return {
    page,
    perPage,
    total,
    onPageChange: setAsked,
    onPerPageChange: (next: number) => {
      setAsked(getPageAfterResize(page, perPage, next));
      setPerPage(next);
    },
  };
};
