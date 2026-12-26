import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FateRequestError } from "@nkzw/fate";
import { describe, expect, it } from "vite-plus/test";

import { describeSaveFailure } from "./describe-save-failure";

const describeRefusal = (error: unknown) => describeSaveFailure({ error, isRefused: true });

describe("describeSaveFailure", () => {
  it("says a session that ended needs signing in to again", () => {
    expect(describeRefusal(new FateRequestError("UNAUTHORIZED", "Sign in"))).toMatchObject({
      title: "You’ve been signed out",
      canTryAgain: true,
    });
  });

  it("offers nothing to try once the document was sent or deleted", () => {
    expect(describeRefusal(new AppError(AppErrorCode.ENVELOPE_LOCKED))).toMatchObject({
      title: "This document has already been sent",
      canTryAgain: false,
    });
    expect(describeRefusal(new FateRequestError("NOT_FOUND", "Document not found"))).toMatchObject({
      title: "This document isn’t here any more",
      canTryAgain: false,
    });
  });

  it("blames the change itself when it isn't valid", () => {
    expect(describeRefusal(new FateRequestError("VALIDATION_ERROR", "Not valid"))).toMatchObject({
      title: "Your last change wasn’t accepted",
      canTryAgain: true,
    });
  });
});
