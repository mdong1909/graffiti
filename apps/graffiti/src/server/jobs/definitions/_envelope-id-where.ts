import type { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";

import { envelopes } from "../../../../db/schema/index";

type EnvelopeIdQuery = {
  id?: string;
  type?: `${EnvelopeType}`;
};

// Takes the plain object built by `unsafeBuildEnvelopeIdQuery`, which is ORM-agnostic.
export const buildEnvelopeIdWhere = (query: EnvelopeIdQuery) => {
  return and(
    query.id ? eq(envelopes.id, query.id) : undefined,
    query.type ? eq(envelopes.type, query.type) : undefined,
  );
};
