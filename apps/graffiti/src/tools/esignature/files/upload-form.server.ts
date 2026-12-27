import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZJsonTextSchema } from "@graffiti/shared/utils/json-text.ts";
import { z } from "zod";

/**
 * The request's multipart body. A body that is not one is refused, never read as an empty upload.
 */
export const readUploadForm = async (request: {
  formData: () => Promise<FormData>;
}): Promise<FormData> => {
  try {
    return await request.formData();
  } catch {
    throw invalidBody("The body must be multipart form data");
  }
};

export const parseUploadTeamId = (form: FormData): number => {
  const estateId = z.coerce.number().int().positive().safeParse(form.get("estateId"));

  if (!estateId.success) {
    throw invalidBody("estateId must be a team id");
  }

  return estateId.data;
};

/**
 * The upload's one `file` part, refused when missing or over `maxBytes`.
 */
export const parseUploadFile = (
  form: FormData,
  maxBytes: number,
  tooLargeMessage: string,
): File => {
  const file = form.get("file");

  if (!(file instanceof File)) {
    throw invalidBody("file is required");
  }

  if (file.size > maxBytes) {
    throw invalidBody(tooLargeMessage);
  }

  return file;
};

/**
 * The upload's JSON `payload` part, checked against `schema`.
 */
export const parseEnvelopeUploadPayload = <Schema extends z.ZodType>(
  form: FormData,
  schema: Schema,
): z.infer<Schema> => {
  const json = ZJsonTextSchema.safeParse(form.get("payload"));

  if (!json.success) {
    throw invalidBody("payload must be JSON text");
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
