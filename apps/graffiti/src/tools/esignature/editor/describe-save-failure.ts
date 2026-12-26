import type { AutosaveFailure } from "@graffiti/client/hooks/use-envelope-autosave.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { match } from "ts-pattern";

type SaveFailureDescription = {
  title: string;
  description: string;
  /** False once nothing can be saved to the document any more, so only what's stored is left to show. */
  canTryAgain: boolean;
};

/** Why an edit isn't saved and what to do about it, in the words the editor shows. */
export const describeSaveFailure = ({
  error,
  isRefused,
}: AutosaveFailure): SaveFailureDescription => {
  if (!isRefused) {
    return {
      title: "Your last change isn’t saved yet",
      description:
        "Check your connection. It’s kept here and tried again by itself, so keep this page open.",
      canTryAgain: true,
    };
  }

  return match(AppError.parseError(error).code)
    .with(AppErrorCode.UNAUTHORIZED, () => ({
      title: "You’ve been signed out",
      description:
        "Your last change isn’t saved. Sign in again in another tab, then come back and try again.",
      canTryAgain: true,
    }))
    .with(AppErrorCode.FORBIDDEN, () => ({
      title: "You can’t change this document any more",
      description: "Your last change isn’t saved. Ask an admin for permission, then try again.",
      canTryAgain: true,
    }))
    .with(AppErrorCode.NOT_FOUND, () => ({
      title: "This document isn’t here any more",
      description: "It may have been deleted, so your last change can’t be saved.",
      canTryAgain: false,
    }))
    .with(
      AppErrorCode.ENVELOPE_LOCKED,
      AppErrorCode.ENVELOPE_COMPLETED,
      AppErrorCode.ENVELOPE_REJECTED,
      AppErrorCode.ENVELOPE_CANCELLED,
      () => ({
        title: "This document has already been sent",
        description: "It can no longer be edited, so your last change can’t be saved.",
        canTryAgain: false,
      }),
    )
    .otherwise(() => ({
      title: "Your last change wasn’t accepted",
      description: "Undo it or change it, then try again.",
      canTryAgain: true,
    }));
};
