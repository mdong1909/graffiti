import { db } from '@graffiti/db';
import { dataContents } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { DataContentType, ZDataContentMetaSchema } from '../../types/data-content-meta';
import { generateDatabaseId } from '../../universal/id';
import { putFileServerSide } from '../../universal/upload/put-file.server';
import { getNormalizedImageFileName, normalizeImage } from './normalize-image';
import type { NormalizeImageOptions } from './normalize-image';

export type CreateDataContentImageOptions = {
  file: {
    name: string;
    arrayBuffer: () => Promise<ArrayBuffer>;
  };
  normalizeOptions?: NormalizeImageOptions;
};

export const createDataContentImage = async ({ file, normalizeOptions }: CreateDataContentImageOptions) => {
  const normalized = await normalizeImage(Buffer.from(await file.arrayBuffer()), normalizeOptions);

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
      message: 'Invalid image meta',
    });
  }

  const { type, data } = await putFileServerSide({
    name: fileName,
    type: normalized.mimeType,
    arrayBuffer: async () => normalized.buffer,
  });

  const [dataContent] = await db
    .insert(dataContents)
    .values({
      id: generateDatabaseId('data'),
      type,
      data,
      metadata: parsedMetadata.data,
    })
    .returning();

  return dataContent;
};
