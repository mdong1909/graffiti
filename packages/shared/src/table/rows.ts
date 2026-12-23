export type TableSort = {
  /** The column's `key`. */
  key: string;
  isDescending: boolean;
};

/** Puts rows in the order of `sortBy`, words by the alphabet and the rest by size. Equal rows stay as they were. */
export const sortRows = <Row>(
  rows: ReadonlyArray<Row>,
  sortBy: (row: Row) => string | number | Date,
  isDescending: boolean,
): Array<Row> => {
  const direction = isDescending ? -1 : 1;

  return rows.toSorted((a, b) => {
    const [first, second] = [sortBy(a), sortBy(b)];

    return typeof first === "string" && typeof second === "string"
      ? first.localeCompare(second, "en-US", { numeric: true }) * direction
      : (Number(first) - Number(second)) * direction;
  });
};

/** The sort after a column's heading is pressed: up first, then the other way each time after. */
export const toggleSort = (sort: TableSort, key: string): TableSort => ({
  key,
  isDescending: sort.key === key && !sort.isDescending,
});

/** The page asked for, or the last there is when the list has become shorter. Pages count from 1. */
export const clampPage = (page: number, perPage: number, total: number) =>
  Math.min(page, Math.max(1, Math.ceil(total / perPage)));

/** The page that still holds the first row shown, once pages are another length. */
export const getPageAfterResize = (page: number, perPage: number, nextPerPage: number) =>
  Math.floor(((page - 1) * perPage) / nextPerPage) + 1;
