import { count, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { ExtendedDocumentStatus } from '@graffiti/db/extended-document-status';
import { envelopes } from '@graffiti/db/schema';

export const getDocumentStats = async () => {
  const counts = await db
    .select({
      status: envelopes.status,
      total: count(),
    })
    .from(envelopes)
    .where(eq(envelopes.type, EnvelopeType.DOCUMENT))
    .groupBy(envelopes.status);

  const stats: Record<Exclude<ExtendedDocumentStatus, 'INBOX' | 'EXPIRED'>, number> = {
    [ExtendedDocumentStatus.DRAFT]: 0,
    [ExtendedDocumentStatus.PENDING]: 0,
    [ExtendedDocumentStatus.COMPLETED]: 0,
    [ExtendedDocumentStatus.REJECTED]: 0,
    [ExtendedDocumentStatus.CANCELLED]: 0,
    [ExtendedDocumentStatus.ALL]: 0,
  };

  counts.forEach((stat) => {
    stats[stat.status] = stat.total;

    stats.ALL += stat.total;
  });

  return stats;
};
