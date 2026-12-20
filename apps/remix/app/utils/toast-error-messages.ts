import { AppErrorCode } from '@documenso/lib/errors/app-error';
import { match } from 'ts-pattern';

export type ToastMessageDescriptor = {
  title: string;
  description: string;
};

export const RECIPIENT_LIMIT_EXCEEDED_ERROR_MESSAGE = {
  title: 'Too many recipients',
  description:
    'This document has too many recipients. Please remove some recipients or contact support if you need more.',
};

export const FAIR_USE_LIMIT_EXCEEDED_ERROR_MESSAGE = {
  title: 'Fair use limit exceeded',
  description: `Your organisation has reached its plan's fair use limit. Please contact your organisation administrator or support to continue.`,
};

const ADMIN_RULE_BLOCKED_SUBMISSION_ERROR_MESSAGE = {
  title: 'Submission blocked',
  description: `This document can't be submitted. Please contact the sender if you believe this is a mistake.`,
};

const ACCOUNT_DISABLED_SUBMISSION_ERROR_MESSAGE = {
  title: 'Link unavailable',
  description: 'This link can no longer be used. Please contact the sender.',
};

const MISSING_CONTENT_IMAGE_ERROR_MESSAGE: ToastMessageDescriptor = {
  title: 'Missing images',
  description: 'One or more image contents have no image. Upload an image for each of them, or remove them.',
};

const ENVELOPE_CONTENT_LIMIT_EXCEEDED_ERROR_MESSAGE: ToastMessageDescriptor = {
  title: 'Envelope content limit exceeded',
  description: 'This envelope has too many content items. Please remove some, or contact support if you need more.',
};

const ENVELOPE_CONTENT_IMAGE_LIMIT_EXCEEDED_ERROR_MESSAGE: ToastMessageDescriptor = {
  title: 'Envelope image content limit exceeded',
  description:
    'This envelope has too many image content items. Please remove some, or contact support if you need more.',
};

export const getDistributeErrorMessage = (code: string): ToastMessageDescriptor => {
  return match(code)
    .with('RECIPIENT_LIMIT_EXCEEDED', () => RECIPIENT_LIMIT_EXCEEDED_ERROR_MESSAGE)
    .with(AppErrorCode.TOO_MANY_REQUESTS, () => FAIR_USE_LIMIT_EXCEEDED_ERROR_MESSAGE)
    .with('ADMIN_RULE_BLOCKED', () => ({
      title: 'Sending blocked',
      description: `This document can't be sent. Please contact support if you believe this is a mistake.`,
    }))
    .with('MISSING_CONTENT_IMAGE', () => MISSING_CONTENT_IMAGE_ERROR_MESSAGE)
    .with('ENVELOPE_CONTENT_LIMIT_EXCEEDED', () => ENVELOPE_CONTENT_LIMIT_EXCEEDED_ERROR_MESSAGE)
    .with('ENVELOPE_CONTENT_IMAGE_LIMIT_EXCEEDED', () => ENVELOPE_CONTENT_IMAGE_LIMIT_EXCEEDED_ERROR_MESSAGE)
    .otherwise(() => ({
      title: 'Something went wrong',
      description: 'An error occurred while distributing the document.',
    }));
};

/**
 * Toast messages for errors thrown while a recipient attempts to complete
 * (sign) a document, so the user knows whether retrying can help and what to
 * do next.
 */
export const getSigningCompletionErrorMessage = (code: string): ToastMessageDescriptor => {
  return match(code)
    .with(AppErrorCode.NOT_FOUND, () => ({
      title: 'Document no longer available',
      description:
        'This document can no longer be signed. It may have been removed by the sender, or your signing access may have been revoked. Please contact the sender for a new signing link.',
    }))
    .with(AppErrorCode.RECIPIENT_HAS_UNSIGNED_FIELDS, () => ({
      title: 'Some fields were not saved',
      description:
        'One or more of your required fields have not been saved. Please refresh the page, complete any empty required fields, and try again.',
    }))
    .with(AppErrorCode.RECIPIENT_OUT_OF_TURN, () => ({
      title: `It's not your turn to sign yet`,
      description:
        'This document is signed in a set order and other recipients must sign before you. You will receive an email when it is your turn.',
    }))
    .with(AppErrorCode.RECIPIENT_EXPIRED, () => ({
      title: 'Signing link expired',
      description: 'Your signing link has expired. Please contact the sender to request a new one.',
    }))
    .with(AppErrorCode.ENVELOPE_COMPLETED, () => ({
      title: 'Document already completed',
      description: 'This document has already been completed and no further signatures can be added.',
    }))
    .with(AppErrorCode.ENVELOPE_REJECTED, () => ({
      title: 'Document rejected',
      description: 'This document has been rejected by a recipient and can no longer be signed.',
    }))
    .with(AppErrorCode.ENVELOPE_CANCELLED, () => ({
      title: 'Document cancelled',
      description:
        'This document has been cancelled by the sender and can no longer be signed. Please contact the sender if you believe this is a mistake.',
    }))
    .with(AppErrorCode.ENVELOPE_DRAFT, () => ({
      title: 'Document not ready',
      description:
        'This document has not been sent for signing yet. Please wait for the sender to send it before signing.',
    }))
    .with('ADMIN_RULE_BLOCKED', () => ADMIN_RULE_BLOCKED_SUBMISSION_ERROR_MESSAGE)
    .with('ACCOUNT_DISABLED', () => ACCOUNT_DISABLED_SUBMISSION_ERROR_MESSAGE)
    .otherwise(() => ({
      title: 'Something went wrong',
      description: 'We were unable to submit this document at this time. Please try again later.',
    }));
};

export const getUploadErrorMessage = (code: string): ToastMessageDescriptor => {
  return match(code)
    .with(AppErrorCode.TOO_MANY_REQUESTS, () => FAIR_USE_LIMIT_EXCEEDED_ERROR_MESSAGE)
    .with('INVALID_DOCUMENT_FILE', () => ({
      title: 'Error',
      description: 'The file is not a valid PDF or is password protected.',
    }))
    .with(AppErrorCode.LIMIT_EXCEEDED, () => ({
      title: 'Error',
      description: 'You have reached your document limit for this month. Please upgrade your plan.',
    }))
    .with('ENVELOPE_ITEM_LIMIT_EXCEEDED', () => ({
      title: 'Error',
      description: 'You have reached the limit of the number of files per envelope.',
    }))
    .with('UNSUPPORTED_FILE_TYPE', () => ({
      title: 'Error',
      description: `This file type isn't supported. Please upload a PDF or Word document.`,
    }))
    .with('CONVERSION_SERVICE_UNAVAILABLE', () => ({
      title: 'Error',
      description: 'Document conversion is temporarily unavailable. Please try again shortly or upload a PDF.',
    }))
    .with('CONVERSION_FAILED', () => ({
      title: 'Error',
      description: `We couldn't convert this file. Please check it's a valid Word document or upload a PDF instead.`,
    }))
    .otherwise(() => ({
      title: 'Error',
      description: 'An error occurred while uploading your document.',
    }));
};

export const getTemplateUseErrorMessage = (code: string): ToastMessageDescriptor => {
  return match(code)
    .with('DOCUMENT_SEND_FAILED', () => ({
      title: 'Error',
      description: 'The document was created but could not be sent to recipients.',
    }))
    .with(AppErrorCode.MISSING_SIGNATURE_FIELD, () => ({
      title: 'Missing signature fields',
      description:
        'The document could not be sent because some signers do not have a signature field. Please edit the template and add a signature field for each signer.',
    }))
    .with('MISSING_CONTENT_IMAGE', () => ({
      title: 'Missing images',
      description:
        'The document could not be sent because one or more image contents have no image. Please edit the template and upload an image for each of them, or remove them.',
    }))
    .with(AppErrorCode.INVALID_BODY, AppErrorCode.INVALID_REQUEST, () => ({
      title: 'Error',
      description: `The document could not be created because of missing or invalid information. Please review the template's recipients and fields.`,
    }))
    .with(AppErrorCode.NOT_FOUND, () => ({
      title: 'Error',
      description: 'The template or one of its recipients could not be found.',
    }))
    .with(AppErrorCode.LIMIT_EXCEEDED, () => ({
      title: 'Error',
      description: 'You have reached your document limit for this plan. Please upgrade your plan.',
    }))
    .with(AppErrorCode.TOO_MANY_REQUESTS, () => FAIR_USE_LIMIT_EXCEEDED_ERROR_MESSAGE)
    .otherwise(() => ({
      title: 'Error',
      description: 'An error occurred while creating document from template.',
    }));
};
