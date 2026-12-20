import type { EnvelopeType } from '@graffiti/db/enums';
import { envelopes } from '@graffiti/db/schema';
import { and, eq } from 'drizzle-orm';

type EnvelopeIdQuery = {
  id?: string;
  type?: `${EnvelopeType}`;
  secondaryId?: string;
};

// Takes the plain object built by `unsafeBuildEnvelopeIdQuery`, which is ORM-agnostic.
export const buildEnvelopeIdWhere = (query: EnvelopeIdQuery) => {
  return and(
    query.id ? eq(envelopes.id, query.id) : undefined,
    query.type ? eq(envelopes.type, query.type) : undefined,
    query.secondaryId ? eq(envelopes.secondaryId, query.secondaryId) : undefined,
  );
};
