import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import type { SessionUser } from "@graffiti/shared/types/session-user.ts";
import type { Context } from "hono";
import { defineHandler } from "void";
import type { z } from "zod";

import { appErrorResponse } from "../../../server/app-error-response";
import { rateLimitMiddleware } from "../../../server/rate-limit";
import { signTokenRateLimit } from "../../../server/rate-limit/rate-limits";
import { getRequestInfo } from "../../../server/request-state";
import { getOptionalSessionState } from "../../../server/require-session";

type SignTokenRequest<Input> = {
  c: Context;

  /**
   * The recipient's signing token from the path: their only credential.
   */
  token: string;
  input: Input;

  /**
   * The signed-in user, if any. A disabled user is kept, as tRPC's public `procedure` kept them: field and access
   * auth decide what an account proves.
   */
  viewer: SessionUser | null;
  requestMetadata: RequestMetadata;
};

/**
 * A route under `routes/api/sign/[token]/` that a recipient calls from their signing link, with no account. Rate
 * limited per IP, since the token is the credential. `input` is read from the query string for a GET and from the
 * JSON body otherwise; anything that fails `schema` is refused with 400 `INVALID_BODY`. The result answers as JSON
 * (`{ ok: true }` for none) and an `AppError` as its JSON with its status and headers.
 */
export const defineSignTokenHandler = <Schema extends z.ZodType, Result extends object | void>(
  schema: Schema,
  run: (request: SignTokenRequest<z.output<Schema>>) => Promise<Result>,
) =>
  defineHandler(rateLimitMiddleware(signTokenRateLimit), async (c) => {
    try {
      const raw: unknown =
        c.req.method === "GET" ? c.req.query() : await c.req.json().catch(() => undefined);
      const input = schema.safeParse(raw);

      if (!input.success) {
        throw new AppError(AppErrorCode.INVALID_BODY, {
          message: "The request body is not valid.",
        });
      }

      const result = await run({
        c,
        token: c.req.param("token") ?? "",
        input: input.data,
        viewer: getOptionalSessionState()?.user ?? null,
        requestMetadata: getRequestInfo().requestMetadata,
      });

      return c.json(result ?? { ok: true });
    } catch (error) {
      if (error instanceof AppError) {
        for (const [key, value] of Object.entries(error.headers ?? {})) {
          c.header(key, value);
        }
      }

      return appErrorResponse(c, error);
    }
  });
