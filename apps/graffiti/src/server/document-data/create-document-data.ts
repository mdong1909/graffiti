import { db } from "../../../db/client";
import { documentDatas } from "../../../db/schema/index";

export type CreateDocumentDataOptions = {
  /** The R2 object key. */
  data: string;

  /**
   * The initial data that was used to create the document data.
   *
   * If not provided, the current data will be used.
   */
  initialData?: string;
};

export const createDocumentData = async ({ data, initialData }: CreateDocumentDataOptions) => {
  const [documentData] = await db
    .insert(documentDatas)
    .values({
      data,
      initialData: initialData || data,
    })
    .returning();

  return documentData;
};
