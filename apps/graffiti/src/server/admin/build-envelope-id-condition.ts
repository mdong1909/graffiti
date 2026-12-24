import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { unsafeBuildEnvelopeIdQuery } from "@graffiti/shared/utils/envelope.ts";
import { eq } from "drizzle-orm";

import { envelopes } from "../../../db/schema/index";

/**
 * Drizzle form of `unsafeBuildEnvelopeIdQuery`, for the admin queries that look an envelope up by ID.
 */
export const unsafeBuildEnvelopeIdCondition = (options: EnvelopeIdOptions) => {
  const { id } = unsafeBuildEnvelopeIdQuery(options);

  return eq(envelopes.id, id);
};
