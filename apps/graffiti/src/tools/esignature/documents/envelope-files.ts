import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TCreateEnvelopePayload } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { ZFieldSchema } from "@graffiti/shared/types/field.ts";
import { z } from "zod";

/**
 * Creates a document from a PDF through `routes/api/files/envelope/create.ts`. Throws the library's `AppError`.
 */
export const uploadEnvelope = async ({
  teamId,
  payload,
  file,
}: {
  teamId: number;
  payload: TCreateEnvelopePayload;
  file: File;
}): Promise<{ id: string }> => {
  const form = new FormData();

  form.append("teamId", String(teamId));
  form.append("payload", JSON.stringify(payload));
  form.append("file", file);

  const response = await fetch("/api/files/envelope/create", {
    method: "POST",
    body: form,
  });

  return await readResponse(
    response,
    z.object({
      id: z.string(),
    }),
  );
};

/**
 * Replaces an envelope item's PDF through `routes/api/files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/replace-pdf.ts`.
 * `fields` is the envelope's whole list, only when the replacement changed it. Throws the library's `AppError`.
 */
export const replaceEnvelopeItemPdf = async ({
  teamId,
  envelopeId,
  envelopeItemId,
  file,
  title,
}: {
  teamId: number;
  envelopeId: string;
  envelopeItemId: string;
  file: File;
  title?: string;
}) => {
  const form = new FormData();

  form.append("teamId", String(teamId));
  form.append("file", file);

  if (title !== undefined) {
    form.append("title", title);
  }

  const response = await fetch(
    `/api/files/envelope/${encodeURIComponent(envelopeId)}/envelopeItem/${encodeURIComponent(envelopeItemId)}/replace-pdf`,
    {
      method: "POST",
      body: form,
    },
  );

  return await readResponse(response, ZReplaceEnvelopeItemPdfResponseSchema);
};

/**
 * An envelope's signing certificate as a PDF, with the file name the server gave it. Throws the library's `AppError`.
 */
export const fetchCertificatePdf = async ({
  teamId,
  envelopeId,
}: {
  teamId: number;
  envelopeId: string;
}): Promise<{ blob: Blob; filename: string }> => {
  const response = await fetch(
    `/api/files/envelope/${encodeURIComponent(envelopeId)}/certificate.pdf?teamId=${encodeURIComponent(String(teamId))}`,
  );

  if (!response.ok) {
    await throwResponseError(response);
  }

  return {
    blob: await response.blob(),
    filename:
      parseContentDispositionFilename(response.headers.get("content-disposition")) ??
      "certificate.pdf",
  };
};

/**
 * The command menu's document search (`routes/api/search.ts`).
 */
export const searchDocuments = async (query: string, signal?: AbortSignal) => {
  const response = await fetch(`/api/search?query=${encodeURIComponent(query)}`, {
    signal,
  });

  return await readResponse(response, ZSearchResultsSchema);
};

/**
 * The file name in a `Content-Disposition` header, from its `filename*` (RFC 5987) or `filename` part.
 */
export const parseContentDispositionFilename = (header: string | null): string | null => {
  if (!header) {
    return null;
  }

  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);

  if (encoded) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      return null;
    }
  }

  const plain = /filename="?([^";]+)"?/i.exec(header);

  return plain ? plain[1] : null;
};

const ZReplaceEnvelopeItemPdfResponseSchema = z.object({
  data: z.object({
    id: z.string(),
    title: z.string(),
    envelopeId: z.string(),
    documentDataId: z.string(),
  }),
  fields: ZFieldSchema.array().optional(),
});

const ZSearchResultsSchema = z.array(
  z.object({
    title: z.string(),
    path: z.string(),
    value: z.string(),
  }),
);

const readResponse = async <Schema extends z.ZodType>(
  response: Response,
  schema: Schema,
): Promise<z.output<Schema>> => {
  if (!response.ok) {
    return await throwResponseError(response);
  }

  return schema.parse(await response.json());
};

/**
 * Throws the library's `AppError` a route answered with, or one for the status when the body carries none.
 */
const throwResponseError = async (response: Response): Promise<never> => {
  const body = z
    .object({
      appError: z.unknown(),
    })
    .safeParse(await response.json().catch(() => null));

  throw (
    (body.success ? AppError.parseFromJSON(body.data.appError) : null) ??
    new AppError(response.status === 401 ? AppErrorCode.UNAUTHORIZED : AppErrorCode.UNKNOWN_ERROR, {
      statusCode: response.status,
    })
  );
};
