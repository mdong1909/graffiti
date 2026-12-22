import { and, eq } from "drizzle-orm";

import type { EnvelopeType } from "@graffiti/db/enums";
import { envelopes } from "@graffiti/db/schema";

import type { EnvelopeIdOptions } from "../../utils/envelope";
import { unsafeBuildEnvelopeIdQuery } from "../../utils/envelope";

/**
 * Drizzle form of `unsafeBuildEnvelopeIdQuery`, for the admin queries that look an envelope up by ID.
 */
export const unsafeBuildEnvelopeIdCondition = (
  options: EnvelopeIdOptions,
  expectedEnvelopeType: EnvelopeType | null,
) => {
  const query: { id: string; type?: EnvelopeType } = unsafeBuildEnvelopeIdQuery(
    options,
    expectedEnvelopeType,
  );

  return and(eq(envelopes.id, query.id), query.type ? eq(envelopes.type, query.type) : undefined);
};
