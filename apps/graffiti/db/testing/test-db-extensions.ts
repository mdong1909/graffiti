import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";

/** Loading a snapshot needs the same extensions it was made with. */
export const TEST_DB_EXTENSIONS = {
  pg_trgm,
};
