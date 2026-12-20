import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import type { PageImage } from '@graffiti/lib/server-only/ai/page-images';
import { MAX_PAGE_IMAGES } from '@graffiti/lib/server-only/ai/page-images';
import type { z } from 'zod';

type PageMeta = Pick<PageImage, 'envelopeItemId' | 'pageNumber' | 'width' | 'height'>;

/**
 * The detect routes take multipart bodies: a `payload` JSON string and one `pages` file per entry
 * of `payload.pages`, in the same order.
 */
export const parseDetectRequest = async <TSchema extends z.ZodType<{ pages: Array<PageMeta> }, z.ZodTypeDef, unknown>>(
  request: Request,
  schema: TSchema,
): Promise<{ payload: z.infer<TSchema>; pageImages: Array<PageImage> }> => {
  const formData = await request.formData();
  const rawPayload = formData.get('payload');

  if (typeof rawPayload !== 'string') {
    throw new AppError(AppErrorCode.INVALID_BODY, { message: 'Missing payload' });
  }

  let json: unknown;

  try {
    json = JSON.parse(rawPayload);
  } catch {
    throw new AppError(AppErrorCode.INVALID_BODY, { message: 'Invalid payload' });
  }

  const parsed = schema.safeParse(json);

  if (!parsed.success) {
    throw new AppError(AppErrorCode.INVALID_BODY, { message: 'Invalid payload' });
  }

  const payload = parsed.data;
  const files = formData.getAll('pages').filter((value): value is File => typeof value !== 'string');

  if (files.length !== payload.pages.length || files.length > MAX_PAGE_IMAGES) {
    throw new AppError(AppErrorCode.INVALID_BODY, { message: 'Page images do not match the payload' });
  }

  const pageImages: Array<PageImage> = await Promise.all(
    payload.pages.map(async (meta, index) => ({
      ...meta,
      image: Buffer.from(await files[index].arrayBuffer()),
    })),
  );

  return { payload, pageImages };
};
