import { toBuffer } from "@graffiti/server/buffer.ts";
import {
  getNormalizedImageFileName,
  normalizeImage,
} from "@graffiti/server/data-content/normalize-image.ts";
import type { NormalizeImageOptions } from "@graffiti/server/data-content/normalize-image.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import {
  DataContentType,
  ZDataContentMetaSchema,
} from "@graffiti/shared/types/data-content-meta.ts";

import { db } from "../../../../db/client";
import { dataContents } from "../../../../db/schema/index";
import { putFileServerSide } from "../../../server/upload/put-file";

export type CreateDataContentImageOptions = {
  file: {
    name: string;
    arrayBuffer: () => Promise<ArrayBuffer>;
  };
  normalizeOptions?: NormalizeImageOptions;
};

export const createDataContentImage = async ({
  file,
  normalizeOptions,
}: CreateDataContentImageOptions) => {
  const normalized = await normalizeImage(toBuffer(await file.arrayBuffer()), normalizeOptions);

  const fileName = getNormalizedImageFileName(file.name, normalized.mimeType);

  // Validated before anything is written to storage so a bad name or dimension
  // cannot leave behind an orphaned object.
  const parsedMetadata = ZDataContentMetaSchema.safeParse({
    type: DataContentType.IMAGE,
    width: normalized.width,
    height: normalized.height,
    mimeType: normalized.mimeType,
    fileName,
    fileSize: normalized.buffer.byteLength,
  });

  if (!parsedMetadata.success) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "Invalid image meta",
    });
  }

  const { data } = await putFileServerSide({
    name: fileName,
    type: normalized.mimeType,
    arrayBuffer: async () => normalized.buffer,
  });

  const [dataContent] = await db
    .insert(dataContents)
    .values({
      id: generateDatabaseId("data"),
      data,
      metadata: parsedMetadata.data,
    })
    .returning();

  return dataContent;
};
