import { FateRequestError } from "@nkzw/fate";
import { describe, expect, it } from "vite-plus/test";

import { AppError, AppErrorCode } from "../errors/app-error.ts";
import { isRefusedWrite } from "./refusedWrite.ts";

const sentByFate = (code: ConstructorParameters<typeof FateRequestError>[0], error: AppError) =>
  new FateRequestError(code, error.message, { issues: { appError: AppError.toJSON(error) } });

describe("isRefusedWrite", () => {
  it("is true when the server said no", () => {
    expect(isRefusedWrite(new FateRequestError("UNAUTHORIZED", "Sign in"))).toBe(true);
    expect(isRefusedWrite(new FateRequestError("FORBIDDEN", "Not yours"))).toBe(true);
    expect(isRefusedWrite(new FateRequestError("VALIDATION_ERROR", "Not valid"))).toBe(true);
    expect(isRefusedWrite(new FateRequestError("NOT_FOUND", "Deleted"))).toBe(true);
    expect(isRefusedWrite(new AppError(AppErrorCode.ENVELOPE_LOCKED))).toBe(true);
    expect(
      isRefusedWrite(sentByFate("BAD_REQUEST", new AppError(AppErrorCode.ENVELOPE_COMPLETED))),
    ).toBe(true);
  });

  it("is false when trying again may work", () => {
    expect(isRefusedWrite(new TypeError("Failed to fetch"))).toBe(false);
    expect(isRefusedWrite(new FateRequestError("INTERNAL_ERROR", "Internal server error."))).toBe(
      false,
    );
    expect(isRefusedWrite(new AppError(AppErrorCode.UNKNOWN_ERROR))).toBe(false);
    expect(
      isRefusedWrite(sentByFate("BAD_REQUEST", new AppError(AppErrorCode.TOO_MANY_REQUESTS))),
    ).toBe(false);
  });
});
