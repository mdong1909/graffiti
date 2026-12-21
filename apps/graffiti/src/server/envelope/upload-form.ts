import { getDocumentUploadSizeLimit } from '@graffiti/lib/constants/app';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { megabytesToBytes } from '@graffiti/lib/universal/unit-convertions';
import { z } from 'zod';

import { ZJsonTextSchema } from '../../shared/json-text';

/**
 * An envelope upload's multipart body: `teamId`, and one or more `files`, each within the document upload limit.
 * A body that does not fit is refused, as tRPC refused input that failed its schema.
 */
export const parseEnvelopeUploadForm = (form: FormData): { teamId: number; files: Array<File> } => {
  const teamId = z.coerce.number().int().positive().safeParse(form.get('teamId'));

  if (!teamId.success) {
    throw invalidBody('teamId must be a team id');
  }

  const files = form.getAll('files').filter((value): value is File => value instanceof File);
  const maxBytes = megabytesToBytes(getDocumentUploadSizeLimit());

  if (files.some((file) => file.size > maxBytes)) {
    throw invalidBody(`File cannot be larger than ${getDocumentUploadSizeLimit()}MB`);
  }

  return {
    teamId: teamId.data,
    files,
  };
};

/**
 * The upload's JSON `payload` part, checked against `schema`.
 */
export const parseEnvelopeUploadPayload = <Schema extends z.ZodType>(
  form: FormData,
  schema: Schema,
): z.infer<Schema> => {
  const json = ZJsonTextSchema.safeParse(form.get('payload'));

  if (!json.success) {
    throw invalidBody('payload must be JSON text');
  }

  const payload = schema.safeParse(json.data);

  if (!payload.success) {
    throw invalidBody(payload.error.message);
  }

  return payload.data;
};

const invalidBody = (message: string) =>
  new AppError(AppErrorCode.INVALID_BODY, {
    message,
  });
