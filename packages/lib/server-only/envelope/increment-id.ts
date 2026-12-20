import { db } from '@graffiti/db';
import { counters } from '@graffiti/db/schema';
import { eq, sql } from 'drizzle-orm';

import { mapDocumentIdToSecondaryId, mapTemplateIdToSecondaryId } from '../../utils/envelope';

const incrementCounter = async (id: 'document' | 'template') => {
  const [counter] = await db
    .update(counters)
    .set({
      value: sql`${counters.value} + 1`,
    })
    .where(eq(counters.id, id))
    .returning();

  if (!counter) {
    throw new Error(`Counter ${id} not found`);
  }

  return counter;
};

export const incrementDocumentId = async () => {
  const documentIdCounter = await incrementCounter('document');

  return {
    documentId: documentIdCounter.value,
    formattedDocumentId: mapDocumentIdToSecondaryId(documentIdCounter.value),
  };
};

export const incrementTemplateId = async () => {
  const templateIdCounter = await incrementCounter('template');

  return {
    templateId: templateIdCounter.value,
    formattedTemplateId: mapTemplateIdToSecondaryId(templateIdCounter.value),
  };
};
