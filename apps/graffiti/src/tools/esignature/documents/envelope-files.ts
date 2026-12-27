import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { z } from "zod";

/**
 * An envelope's signing certificate as a PDF, with the file name the server gave it. Throws the library's `AppError`.
 */
export const fetchCertificatePdf = async ({
  estateId,
  envelopeId,
}: {
  estateId: number;
  envelopeId: string;
}): Promise<{ blob: Blob; filename: string }> => {
  const response = await fetch(
    `/api/files/envelope/${encodeURIComponent(envelopeId)}/certificate.pdf?estateId=${encodeURIComponent(String(estateId))}`,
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
