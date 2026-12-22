import { createPdfImage, pdfImageToDomImage } from "@graffiti/pdf-canvas/index";
import { readImageInfo, transformImage } from "@graffiti/server/images/images.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import type {
  ContentImageMap,
  ContentImageSource,
} from "@graffiti/shared/content-renderer/content-renderer.ts";
import type { EnvelopeContent } from "@graffiti/shared/records/rows.ts";
import { DataContentType } from "@graffiti/shared/types/data-content-meta.ts";
import { getDataContentIds } from "@graffiti/shared/utils/envelope-content.ts";
import { inArray } from "drizzle-orm";
import pMap from "p-map";

import { db } from "../../../../db/client";
import { dataContents } from "../../../../db/schema/index";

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
