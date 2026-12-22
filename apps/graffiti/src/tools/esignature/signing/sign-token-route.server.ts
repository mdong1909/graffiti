import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import type { Context } from "hono";
import { defineHandler } from "void";
import type { z } from "zod";

import { appErrorResponse } from "../../../server/app-error-response";
import { rateLimitMiddleware } from "../../../server/rate-limit";
import { signTokenRateLimit } from "../../../server/rate-limit/rate-limits";
import { getRequestInfo } from "../../../server/request-state";
import { getOptionalSessionState } from "../../../server/require-session";
import { findRecipientAccess } from "./recipient-access.server";
import { assertSignerAccess } from "./signer-account.server";
import type { Signer, SigningViewer } from "./signer-account.server";

type SignTokenRequest<Input> = {
  c: Context;

  /**
   * The recipient's signing token from the path: a vendor's only credential.
   */
  token: string;
  input: Input;

  /**
   * The signed-in person, if any.
   */
  viewer: SigningViewer | undefined;

  /**
   * Who the token belongs to. Null for a token no recipient has, which `run` answers itself.
   */
  recipient: {
    recipientId: number;
    signer: Signer;
  } | null;
  requestMetadata: RequestMetadata;
};

/**
 * A route under `routes/api/sign/[token]/` that a recipient calls from their signing link. A vendor needs no account;
 * someone who has one must be signed in to it (`findRecipientAccess`), unless the route is `openToAnyone` with the
 * link. Rate limited per IP, since the token is the credential. `input` is read from the query string for a GET and from the
 * JSON body otherwise; anything that fails `schema` is refused with 400 `INVALID_BODY`. The result answers as JSON
 * (`{ ok: true }` for none) and an `AppError` as its JSON with its status and headers.
 */
export const defineSignTokenHandler = <Schema extends z.ZodType, Result extends object | void>(
  schema: Schema,
  run: (request: SignTokenRequest<z.output<Schema>>) => Promise<Result>,
  { openToAnyone = false }: { openToAnyone?: boolean } = {},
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

      const token = c.req.param("token") ?? "";
      const session = getOptionalSessionState();
      const recipient = await findRecipientAccess({
        token,
        viewerId: session?.user.id,
      });

      if (recipient && !openToAnyone) {
        assertSignerAccess(recipient.access);
      }

      const result = await run({
        c,
        token,
        input: input.data,
        viewer: session
          ? {
              userId: session.user.id,
              sessionId: session.session.id,
            }
          : undefined,
        recipient,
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
