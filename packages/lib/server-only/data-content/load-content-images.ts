import { db } from '@graffiti/db';
import { dataContents } from '@graffiti/db/schema';
import type { EnvelopeContent } from '@graffiti/db/types';
import { createPdfImage, pdfImageToDomImage } from '@graffiti/pdf-canvas';
import { inArray } from 'drizzle-orm';
import pMap from 'p-map';
import sharp from 'sharp';

import { DataContentType } from '../../types/data-content-meta';
import type { ContentImageMap, ContentImageSource } from '../../universal/content-renderer/content-renderer';
import { getFileServerSide } from '../../universal/upload/get-file.server';
import { getDataContentIds } from '../../utils/envelope-content';

export const loadContentImages = async (
  contents: Array<Pick<EnvelopeContent, 'dataContentId'>>,
): Promise<ContentImageMap> => {
  const dataContentIds = getDataContentIds(contents);

  if (dataContentIds.length === 0) {
    return new Map();
  }

  const rows = await db.select().from(dataContents).where(inArray(dataContents.id, dataContentIds));

  const entries = await pMap(
    rows,
    async (dataContent): Promise<[string, ContentImageSource] | null> => {
      if (dataContent.metadata.type !== DataContentType.IMAGE) {
        return null;
      }

      const bytes = await getFileServerSide({
        type: dataContent.type,
        data: dataContent.data,
      });

      const embeddable = await toEmbeddableImage(bytes);

      return [dataContent.id, pdfImageToDomImage(createPdfImage(embeddable))];
    },
    { concurrency: 6 },
  );

  return new Map(entries.filter((entry) => entry !== null));
};

// Uploads are normalized to PNG or JPEG, but WebP uploads from before that are still stored as WebP, and PDF can't embed them.
const toEmbeddableImage = async (bytes: Uint8Array) => {
  const { format } = await sharp(bytes).metadata();

  if (format === 'png' || format === 'jpeg') {
    return bytes;
  }

  return new Uint8Array(await sharp(bytes).png().toBuffer());
};
