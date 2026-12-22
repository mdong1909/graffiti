import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { match } from "ts-pattern";

export type ErrorMessageDescriptor = {
  title: string;
  description: string;
};

const TOO_MANY_REQUESTS_ERROR_MESSAGE = {
  title: "Too many requests",
  description: "Too many requests were made in a short time. Please try again later.",
};

const ACCOUNT_DISABLED_SUBMISSION_ERROR_MESSAGE = {
  title: "Link unavailable",
  description: "This link can no longer be used. Please contact the sender.",
};

const MISSING_CONTENT_IMAGE_ERROR_MESSAGE: ErrorMessageDescriptor = {
  title: "Missing images",
  description:
    "One or more image contents have no image. Upload an image for each of them, or remove them.",
};

export const getDistributeErrorMessage = (code: string): ErrorMessageDescriptor => {
  return match(code)
    .with(AppErrorCode.TOO_MANY_REQUESTS, () => TOO_MANY_REQUESTS_ERROR_MESSAGE)
    .with("MISSING_CONTENT_IMAGE", () => MISSING_CONTENT_IMAGE_ERROR_MESSAGE)
    .otherwise(() => ({
      title: "Something went wrong",
      description: "An error occurred while distributing the document.",
    }));
};

/**
 * Messages for errors thrown while a recipient attempts to complete
 * (sign) a document, so the user knows whether retrying can help and what to
 * do next.
 */
export const getSigningCompletionErrorMessage = (code: string): ErrorMessageDescriptor => {
  return match(code)
    .with(AppErrorCode.NOT_FOUND, () => ({
      title: "Document no longer available",
      description:
        "This document can no longer be signed. It may have been removed by the sender, or your signing access may have been revoked. Please contact the sender for a new signing link.",
    }))
    .with(AppErrorCode.RECIPIENT_HAS_UNSIGNED_FIELDS, () => ({
      title: "Some fields were not saved",
      description:
        "One or more of your required fields have not been saved. Please refresh the page, complete any empty required fields, and try again.",
    }))
    .with("FIELDS_NOT_SAVED", () => ({
      title: "Some fields were not saved",
      description:
        "Some of what you filled in wasn't saved, so nothing has been signed. Close this, check your fields, and fill in the ones that are missing.",
    }))
    .with("IDENTITY_NOT_CONFIRMED", () => ({
      title: "Not confirmed",
      description:
        "We couldn't confirm that it's you, so nothing has been signed. Please try again.",
    }))
    .with("CONFIRMATION_REQUIRED", () => ({
      title: "Confirm it's you",
      description:
        "Your confirmation has run out, so nothing has been signed. Please confirm again.",
    }))
    .with(AppErrorCode.TOO_MANY_REQUESTS, () => ({
      title: "Too many attempts",
      description:
        "There were too many attempts in a short time, so nothing has been signed. Please wait 15 minutes and try again.",
    }))
    .with("SIGNER_SIGN_IN_REQUIRED", "SIGNER_WRONG_ACCOUNT", () => ({
      title: "Sign in again",
      description:
        "You are no longer signed in as the person this document was sent to. Refresh the page and sign in again.",
    }))
    .with("RECIPIENT_EMAIL_MISSING", () => ({
      title: "Email missing",
      description:
        "The sender has to add your email address before you can sign. Please contact the sender.",
    }))
    .with(AppErrorCode.RECIPIENT_OUT_OF_TURN, () => ({
      title: `It's not your turn to sign yet`,
      description:
        "This document is signed in a set order and other recipients must sign before you. You will receive an email when it is your turn.",
    }))
    .with(AppErrorCode.RECIPIENT_EXPIRED, () => ({
      title: "Signing link expired",
      description: "Your signing link has expired. Please contact the sender to request a new one.",
    }))
    .with(AppErrorCode.ENVELOPE_COMPLETED, () => ({
      title: "Document already completed",
      description:
        "This document has already been completed and no further signatures can be added.",
    }))
    .with(AppErrorCode.ENVELOPE_REJECTED, () => ({
      title: "Document rejected",
      description: "This document has been rejected by a recipient and can no longer be signed.",
    }))
    .with(AppErrorCode.ENVELOPE_CANCELLED, () => ({
      title: "Document cancelled",
      description:
        "This document has been cancelled by the sender and can no longer be signed. Please contact the sender if you believe this is a mistake.",
    }))
    .with(AppErrorCode.ENVELOPE_DRAFT, () => ({
      title: "Document not ready",
      description:
        "This document has not been sent for signing yet. Please wait for the sender to send it before signing.",
    }))
    .with("ACCOUNT_DISABLED", () => ACCOUNT_DISABLED_SUBMISSION_ERROR_MESSAGE)
    .otherwise(() => ({
      title: "Something went wrong",
      description: "We were unable to submit this document at this time. Please try again later.",
    }));
};

export const getUploadErrorMessage = (code: string): ErrorMessageDescriptor => {
  return match(code)
    .with(AppErrorCode.TOO_MANY_REQUESTS, () => TOO_MANY_REQUESTS_ERROR_MESSAGE)
    .with("INVALID_DOCUMENT_FILE", () => ({
      title: "Error",
      description: "The file is not a valid PDF or is password protected.",
    }))
    .with("UNSUPPORTED_FILE_TYPE", () => ({
      title: "Error",
      description: `This file type isn't supported. Please upload a PDF.`,
    }))
    .otherwise(() => ({
      title: "Error",
      description: "An error occurred while uploading your document.",
    }));
};
