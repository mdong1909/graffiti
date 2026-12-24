import { eq } from "drizzle-orm";

import { envelopes } from "../../../../db/schema/index";

// Takes the plain object built by `unsafeBuildEnvelopeIdQuery`, which is ORM-agnostic.
export const buildEnvelopeIdWhere = ({ id }: { id: string }) => eq(envelopes.id, id);
