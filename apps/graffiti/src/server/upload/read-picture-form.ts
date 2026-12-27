/**
 * The form a picture is uploaded with, or null for one that was cut off. A removal sends no fields, which some clients
 * send as an empty body rather than an empty form. Anything else that fails to parse must not pass for a removal.
 */
export const readPictureForm = async (request: Request): Promise<FormData | null> => {
  if (request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    return await request.formData().catch(() => null);
  }

  const text = await request.text().catch(() => null);

  return text === "" ? new FormData() : null;
};
