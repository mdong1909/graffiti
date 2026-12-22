import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FateRequestError as ClientFateRequestError } from "@nkzw/fate";
import { describe, expect, it } from "vite-plus/test";

import { toFateError } from "./errors";

describe("toFateError", () => {
  it("maps the AppError status onto the fate code and status", () => {
    expect(toFateError(new AppError(AppErrorCode.NOT_FOUND))).toMatchObject({
      code: "NOT_FOUND",
      status: 404,
    });
    expect(toFateError(new AppError(AppErrorCode.UNAUTHORIZED))).toMatchObject({
      code: "UNAUTHORIZED",
      status: 401,
    });
    expect(toFateError(new AppError("ACCOUNT_DISABLED", { statusCode: 403 }))).toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
    expect(toFateError(new AppError(AppErrorCode.WEBHOOK_HTTPS_REQUIRED))).toMatchObject({
      code: "BAD_REQUEST",
      status: 400,
    });
    expect(toFateError(new AppError(AppErrorCode.UNKNOWN_ERROR))).toMatchObject({
      code: "INTERNAL_ERROR",
      status: 500,
    });
  });

  it("carries the AppError to the browser, where AppError.parseError reads its code back", () => {
    const fateError = toFateError(
      new AppError(AppErrorCode.WEBHOOK_HTTPS_REQUIRED, {
        message: "The URL must use HTTPS.",
        userMessage: "Use HTTPS.",
      }),
    );

    // What the browser's client builds from the wire: only the code, the message and `issues` cross it.
    const received = new ClientFateRequestError(fateError.code, fateError.message, {
      issues: structuredClone(fateError.issues),
    });

    expect(AppError.parseError(received)).toMatchObject({
      code: AppErrorCode.WEBHOOK_HTTPS_REQUIRED,
      message: "The URL must use HTTPS.",
      userMessage: "Use HTTPS.",
    });
  });
});
