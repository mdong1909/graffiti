import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

/**
 * Posts to one of the app's own routes (`routes/api/*`): a `FormData` as multipart, anything else as JSON. A
 * refusal throws the route's `AppError`, so a `catch` with `AppError.parseError` reads its code as with fate.
 */
export const postAppRoute = async (
  path: string,
  body: FormData | Record<string, string | number | boolean | null>,
): Promise<void> => {
  const isForm = body instanceof FormData;

  const response = await fetch(path, {
    method: "POST",
    headers: isForm ? undefined : { "content-type": "application/json" },
    body: isForm ? body : JSON.stringify(body),
  });

  if (response.ok) {
    return;
  }

  const json: unknown = await response.json().catch(() => null);

  throw (
    AppError.parseFromJSON(json) ??
    // The rate limiter answers before the route does, without an `AppError`.
    new AppError(
      response.status === 429 ? AppErrorCode.TOO_MANY_REQUESTS : AppErrorCode.UNKNOWN_ERROR,
      {
        statusCode: response.status,
      },
    )
  );
};
