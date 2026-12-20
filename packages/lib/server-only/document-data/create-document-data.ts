import { db } from '@graffiti/db';
import type { DocumentDataType } from '@graffiti/db/enums';
import { documentDatas } from '@graffiti/db/schema';

export type CreateDocumentDataOptions = {
  type: DocumentDataType;
  data: string;

  /**
   * The initial data that was used to create the document data.
   *
   * If not provided, the current data will be used.
   */
  initialData?: string;
};

export const createDocumentData = async ({ type, data, initialData }: CreateDocumentDataOptions) => {
  const [documentData] = await db
    .insert(documentDatas)
    .values({
      type,
      data,
      initialData: initialData || data,
    })
    .returning();

  return documentData;
};
