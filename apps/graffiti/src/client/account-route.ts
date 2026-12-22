import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { z } from "zod";

/**
 * Posts to one of the `/api/account/*` routes and answers its JSON, parsed with `schema`. A refusal throws the
 * library's `AppError`, so `AppError.parseError` reads the same code tRPC sent.
 */
export const postAccountRoute = async <Schema extends z.ZodType>(
  path: string,
  body: FormData | Record<string, number | string | null>,
  schema: Schema,
): Promise<z.infer<Schema>> => {
  const response = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    ...(body instanceof FormData
      ? {
          body,
        }
      : {
          body: JSON.stringify(body),
          headers: {
            "content-type": "application/json",
          },
        }),
  });

  const json: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw (
      AppError.parseFromJSON(json) ??
      new AppError(AppErrorCode.UNKNOWN_ERROR, {
        statusCode: response.status,
      })
    );
  }

  return schema.parse(json);
};
