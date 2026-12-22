import { db } from "@graffiti/db";
import { dataContents } from "@graffiti/db/schema";
import type { EnvelopeContent } from "@graffiti/db/types";
import { createPdfImage, pdfImageToDomImage } from "@graffiti/pdf-canvas";
import { inArray } from "drizzle-orm";
import pMap from "p-map";

import { DataContentType } from "../../types/data-content-meta";
import type {
  ContentImageMap,
  ContentImageSource,
} from "../../universal/content-renderer/content-renderer";
import { getFileServerSide } from "../../universal/upload/get-file.server";
import { getDataContentIds } from "../../utils/envelope-content";
import { readImageInfo, transformImage } from "../../utils/images/images";

export const loadContentImages = async (
  contents: Array<Pick<EnvelopeContent, "dataContentId">>,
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
  const { format } = await readImageInfo(bytes);

  if (format === "image/png" || format === "image/jpeg") {
    return bytes;
  }

  return await transformImage(bytes, {
    output: {
      format: "image/png",
    },
  });
};
