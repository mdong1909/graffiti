import type { ReactElement } from "react";

import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { logger } from "@graffiti/lib/utils/logger";

import { attachmentsFitInMessage } from "./attachment-size";
import type { EmailAddress, MailAddress } from "./email-address";
import { toEmailAddress } from "./email-address";
import { nextScopedIdempotencyKey } from "./idempotency-scope";
import type { BrandingSettings } from "./providers/branding";

import { render } from "./render";

type MailAttachment = {
  filename: string;
  content: Uint8Array;
  contentType?: string;
};

export type SendMailOptions = {
  to: MailAddress | Array<MailAddress>;
  subject: string;
  react: ReactElement;
  branding?: BrandingSettings;
  /**
   * Omit to use the project's sender. `void/email` rejects any address outside the project's
   * domains with `INVALID_FROM`.
   */
  from?: MailAddress;
  replyTo?: MailAddress;
  headers?: Record<string, string>;
  attachments?: Array<MailAttachment>;
  /**
   * Called when the attachments would push the message over the 5 MiB cap. Return the body to send
   * in place of `react`, with a link to the files instead; the attachments are dropped. Without it
   * the message goes out with a warning and no attachments, relying on the link already in the body.
   * P2-D builds the signed download route this should point at.
   */
  onAttachmentsTooLarge?: (attachments: Array<MailAttachment>) => Promise<ReactElement>;
  /**
   * Deduplicates the send for 30 days. Inside a job step (`withEmailIdempotencyScope`) it defaults to
   * the step's key plus the send's position and recipients, so a retried step does not send twice.
   */
  idempotencyKey?: string;
};

type OutboundEmail = {
  from?: EmailAddress;
  to: Array<EmailAddress>;
  subject: string;
  text: string;
  html: string;
  replyTo?: EmailAddress;
  headers?: Record<string, string>;
  attachments?: Array<MailAttachment>;
  idempotencyKey?: string;
};

type EmailSendResult =
  | { ok: true }
  | { ok: false; error: { code: string; message: string } }
  | {
      ok: false;
      deliveries: Array<{
        ok: boolean;
        recipient: string;
        error?: { code: string; message: string };
      }>;
    };

export type EmailSender = (message: OutboundEmail) => Promise<EmailSendResult>;

let emailSender: EmailSender | undefined;

/**
 * `void/email` types leak into every package that imports them, so the app registers `sendEmail`
 * here from `apps/graffiti/middleware/01.email-sender.ts`.
 */
export const setEmailSender = (sender: EmailSender) => {
  emailSender = sender;
};

export const sendMail = async (options: SendMailOptions) => {
  if (!emailSender) {
    throw new AppError(AppErrorCode.NOT_SETUP, {
      message: "No email sender registered. Call setEmailSender() at startup.",
    });
  }

  const { attachments, branding } = options;

  const recipients = (Array.isArray(options.to) ? options.to : [options.to]).map(toEmailAddress);

  const idempotencyKey =
    options.idempotencyKey ?? nextScopedIdempotencyKey(recipients.map(({ email }) => email));

  let { react } = options;
  let [html, text] = await renderBody(react, branding);

  let attachmentsToSend = attachments;

  if (attachments && attachments.length > 0) {
    const fits = attachmentsFitInMessage({
      attachmentByteLengths: attachments.map((attachment) => attachment.content.byteLength),
      bodyByteLength: new TextEncoder().encode(html).byteLength,
    });

    if (!fits) {
      attachmentsToSend = undefined;

      logger.warn(
        { subject: options.subject },
        "Email attachments exceed the 5 MiB cap and were dropped",
      );

      if (options.onAttachmentsTooLarge) {
        react = await options.onAttachmentsTooLarge(attachments);
        [html, text] = await renderBody(react, branding);
      }
    }
  }

  const result = await emailSender({
    from: options.from ? toEmailAddress(options.from) : undefined,
    to: recipients,
    subject: options.subject,
    html,
    text,
    replyTo: options.replyTo ? toEmailAddress(options.replyTo) : undefined,
    headers: options.headers,
    attachments: attachmentsToSend,
    idempotencyKey,
  });

  if (!result.ok) {
    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: `Failed to send email: ${describeFailure(result)}`,
    });
  }
};

const renderBody = (react: ReactElement, branding: BrandingSettings | undefined) =>
  Promise.all([render(react, { branding }), render(react, { branding, plainText: true })]);

const describeFailure = (result: Exclude<EmailSendResult, { ok: true }>) => {
  if ("error" in result) {
    return `${result.error.code}: ${result.error.message}`;
  }

  return result.deliveries
    .filter((delivery) => !delivery.ok)
    .map((delivery) => `${delivery.recipient} ${delivery.error?.code ?? "UNKNOWN"}`)
    .join(", ");
};
