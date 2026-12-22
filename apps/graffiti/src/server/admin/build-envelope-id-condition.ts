import type { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { unsafeBuildEnvelopeIdQuery } from "@graffiti/shared/utils/envelope.ts";
import { and, eq } from "drizzle-orm";

import { envelopes } from "../../../db/schema/index";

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
