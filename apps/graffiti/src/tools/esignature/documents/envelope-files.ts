import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZDataContentImageMeta } from "@graffiti/shared/types/data-content-meta.ts";
import { ZEnvelopeContentSchema } from "@graffiti/shared/types/envelope-content.ts";
import type { TCreateEnvelopePayload } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { ZFieldSchema } from "@graffiti/shared/types/field.ts";
import { z } from "zod";

/**
 * Creates a document from PDFs through `routes/api/files/envelope/create.ts`. Throws the library's `AppError`.
 */
export const uploadEnvelope = async ({
  teamId,
  payload,
  files,
}: {
  teamId: number;
  payload: TCreateEnvelopePayload;
  files: Array<File>;
}): Promise<{ id: string }> => {
  const form = new FormData();

  form.append("teamId", String(teamId));
  form.append("payload", JSON.stringify(payload));

  for (const file of files) {
    form.append("files", file);
  }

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
 * Adds PDFs to an envelope through `routes/api/files/envelope/[envelopeId]/items.ts`. Throws the library's
 * `AppError`.
 */
export const uploadEnvelopeItems = async ({
  teamId,
  envelopeId,
  files,
}: {
  teamId: number;
  envelopeId: string;
  files: Array<File>;
}) => {
  const form = new FormData();

  form.append("teamId", String(teamId));

  for (const file of files) {
    form.append("files", file);
  }

  const response = await fetch(`/api/files/envelope/${encodeURIComponent(envelopeId)}/items`, {
    method: "POST",
    body: form,
  });

  return (await readResponse(response, ZEnvelopeItemsUploadSchema)).data;
};

/**
 * Replaces an envelope item's PDF through `routes/api/files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/replace-pdf.ts`.
 * `fields` and `contents` are the envelope's whole lists, only when the replacement changed them. Throws the
 * library's `AppError`.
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
 * Attaches an image to an image content through `routes/api/files/envelope/[envelopeId]/content/[envelopeContentId]/image.ts`.
 * Throws the library's `AppError`.
 */
export const uploadEnvelopeContentImage = async ({
  teamId,
  envelopeId,
  envelopeContentId,
  file,
}: {
  teamId: number;
  envelopeId: string;
  envelopeContentId: string;
  file: File;
}) => {
  const form = new FormData();

  form.append("teamId", String(teamId));
  form.append("file", file);

  const response = await fetch(
    `/api/files/envelope/${encodeURIComponent(envelopeId)}/content/${encodeURIComponent(envelopeContentId)}/image`,
    {
      method: "POST",
      body: form,
    },
  );

  return await readResponse(response, ZContentImageUploadSchema);
};

/**
 * A generated PDF of an envelope (`certificate` or `audit-log`), with the file name the server gave it. Throws the
 * library's `AppError`.
 */
export const fetchEnvelopePdf = async ({
  teamId,
  envelopeId,
  kind,
}: {
  teamId: number;
  envelopeId: string;
  kind: "certificate" | "audit-log";
}): Promise<{ blob: Blob; filename: string }> => {
  const response = await fetch(
    `/api/files/envelope/${encodeURIComponent(envelopeId)}/${kind}.pdf?teamId=${encodeURIComponent(String(teamId))}`,
  );

  if (!response.ok) {
    await throwResponseError(response);
  }

  return {
    blob: await response.blob(),
    filename:
      parseContentDispositionFilename(response.headers.get("content-disposition")) ?? `${kind}.pdf`,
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

const ZEnvelopeItemsUploadSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      envelopeId: z.string(),
      order: z.number(),
      documentDataId: z.string(),
    }),
  ),
});

const ZReplaceEnvelopeItemPdfResponseSchema = z.object({
  data: z.object({
    id: z.string(),
    title: z.string(),
    envelopeId: z.string(),
    order: z.number(),
    documentDataId: z.string(),
  }),
  fields: ZFieldSchema.array().optional(),
  contents: ZEnvelopeContentSchema.array().optional(),
});

const ZContentImageUploadSchema = z.object({
  content: ZEnvelopeContentSchema,
  dataContent: z.object({
    id: z.string(),
    metadata: ZDataContentImageMeta,
  }),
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
