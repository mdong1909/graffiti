import { Image as SkiaImage } from '@documenso/skia-canvas';
import type { EnvelopeContent } from '@graffiti/db/types';
import { prisma } from '@graffiti/prisma';
import pMap from 'p-map';

import { DataContentType } from '../../types/data-content-meta';
import type { ContentImageMap, ContentImageSource } from '../../universal/content-renderer/content-renderer';
import { getFileServerSide } from '../../universal/upload/get-file.server';
import { getDataContentIds } from '../../utils/envelope-content';
import { skiaImageToDomImage } from '../../utils/skia-konva';

export const loadContentImages = async (
  contents: Array<Pick<EnvelopeContent, 'dataContentId'>>,
): Promise<ContentImageMap> => {
  const dataContentIds = getDataContentIds(contents);

  if (dataContentIds.length === 0) {
    return new Map();
  }

  const dataContents = await prisma.dataContent.findMany({
    where: {
      id: {
        in: dataContentIds,
      },
    },
  });

  const entries = await pMap(
    dataContents,
    async (dataContent): Promise<[string, ContentImageSource] | null> => {
      if (dataContent.metadata.type !== DataContentType.IMAGE) {
        return null;
      }

      const bytes = await getFileServerSide({
        type: dataContent.type,
        data: dataContent.data,
      });

      return [dataContent.id, skiaImageToDomImage(new SkiaImage(Buffer.from(bytes)))];
    },
    { concurrency: 6 },
  );

  return new Map(entries.filter((entry) => entry !== null));
};
