import { findAuthenticSender } from "@graffiti/server/email/find-authentic-sender.ts";
import { hasSomePermission, UPLOAD_FILES } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { PDF_TYPE, readUploadType } from "@graffiti/shared/files/file-types.ts";
import type { UploadType } from "@graffiti/shared/files/file-types.ts";
import { nanoid } from "@graffiti/shared/id.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { parseEmail, ParseEmailError } from "void/email";
import type { ParsedEmail } from "void/email";

import { fileEmailRateLimit } from "../../server/rate-limit/rate-limits";
import { getActiveMembership } from "../../server/team/get-active-team";
import { getTeamSettings } from "../../server/team/get-team-settings";
import { findUserByProvidedEmail } from "../../server/user/find-user-by-provided-email";
import { addUploadedPdf, addUploadedPhoto } from "./add-file.server";

const MAX_FILES = 20;

/** Logos in a signature are smaller, and photos that a phone puts in the text are larger. */
const MIN_EMBEDDED_PHOTO_BYTES = 50 * 1024;

/**
 * Adds the PDFs and photos of an email sent to `estateEmail` to the estate's files, for the members an admin picked in
 * its settings. Each estate runs as its own app, and Void brings an app only the emails to its own address. Whoever sent
 * it hears of a refusal from their own mail server.
 */
export const receiveFilesEmail = async (
  message: Parameters<typeof parseEmail>[0],
  estateEmail: string | undefined,
) => {
  // Void also brings what is sent to the address with a tag, such as answers to `+noreply`, which the app's own emails
  // come from.
  if (!estateEmail || message.to.toLowerCase() !== estateEmail.toLowerCase()) {
    message.setReject("This address doesn't take email.");
    return;
  }

  const email = await parseEmail(message).catch((error: unknown) => {
    if (error instanceof ParseEmailError) {
      return null;
    }

    throw error;
  });

  if (!email) {
    message.setReject("This email couldn't be read.");
    return;
  }

  const userId = await findUploader(email);

  if (userId === null) {
    // The same answer to everyone, so it tells nobody who is a member.
    message.setReject("This address only takes files from the people the estate has picked.");
    return;
  }

  const files = email.attachments.flatMap(readAttachment);

  if (files.length === 0) {
    message.setReject("This email has no PDFs or photos attached.");
    return;
  }

  if (files.length > MAX_FILES) {
    message.setReject(`An email can bring up to ${MAX_FILES} files.`);
    return;
  }

  const { isLimited } = await fileEmailRateLimit.check({
    ip: undefined,
    identifier: String(userId),
  });

  if (isLimited) {
    message.setReject("Too many emails today. Upload the files in Graffiti.");
    return;
  }

  const batchId = nanoid();
  let unreadableCount = 0;

  for (const file of files) {
    unreadableCount += (await addFile(userId, file, batchId)) ? 0 : 1;
  }

  if (unreadableCount === files.length) {
    message.setReject("The attached photos couldn't be read.");
  }
};

/** Null unless the email is really from someone who may email files to their estate. */
const findUploader = async ({ headerLines }: ParsedEmail) => {
  const address = findAuthenticSender(headerLines);
  const user = address && (await findUserByProvidedEmail({ email: address }));

  // Whoever wrote an unverified address on an account may not be who has it.
  if (!user || !user.emailVerified) {
    return null;
  }

  const membership = await getActiveMembership(user.id);

  if (!membership || !hasSomePermission(membership, UPLOAD_FILES)) {
    return null;
  }

  const { fileEmailSenderIds } = await getTeamSettings({ estateId: membership.estateId });

  return fileEmailSenderIds.includes(user.id) ? user.id : null;
};

type EmailedFile = {
  name: string;
  bytes: Uint8Array;
  type: UploadType;
};

const readAttachment = ({
  filename,
  content,
  contentId,
  disposition,
}: ParsedEmail["attachments"][number]): Array<EmailedFile> => {
  const bytes =
    typeof content === "string" ? new TextEncoder().encode(content) : new Uint8Array(content);
  const type = readUploadType(bytes);
  const isEmbedded = disposition === "inline" || Boolean(contentId);

  if (!type || (type !== PDF_TYPE && isEmbedded && bytes.length < MIN_EMBEDDED_PHOTO_BYTES)) {
    return [];
  }

  return [{ name: filename ?? "", bytes, type }];
};

/** False when it can't be read. One the estate has already is left as it is, so an email that comes twice adds nothing. */
const addFile = async (userId: number, { type, ...file }: EmailedFile, batchId: string) => {
  const upload = { ...file, refuseCopy: true, batchId };

  try {
    await (type === PDF_TYPE
      ? addUploadedPdf(userId, { ...upload, preview: null, sample: null })
      : addUploadedPhoto(userId, { ...upload, type }));

    return true;
  } catch (error) {
    const { code } = AppError.parseError(error);

    if (code === AppErrorCode.ALREADY_EXISTS) {
      return true;
    }

    if (code === AppErrorCode.INVALID_REQUEST) {
      logger.warn({ err: error, userId }, "Left an unreadable photo out of an email's files");
      return false;
    }

    throw error;
  }
};
