import { findAuthenticSender } from "@graffiti/server/email/find-authentic-sender.ts";
import { hasSomePermission, UPLOAD_FILES } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { PDF_TYPE, readUploadType } from "@graffiti/shared/files/file-types.ts";
import type { UploadType } from "@graffiti/shared/files/file-types.ts";
import { nanoid } from "@graffiti/shared/id.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { eq } from "drizzle-orm";
import { parseEmail, ParseEmailError } from "void/email";
import type { ParsedEmail } from "void/email";

import { db } from "../../../db/client";
import { estateGlobalSettings, estates } from "../../../db/schema/index";
import { fileEmailRateLimit } from "../../server/rate-limit/rate-limits";
import { getActiveMembership } from "../../server/team/get-active-team";
import { findUserByProvidedEmail } from "../../server/user/find-user-by-provided-email";
import { addUploadedPdf, addUploadedPhoto } from "./add-file.server";

const MAX_FILES = 20;

/** Logos in a signature are smaller, and photos that a phone puts in the text are larger. */
const MIN_EMBEDDED_PHOTO_BYTES = 50 * 1024;

/**
 * Adds the PDFs and photos of an email sent to an estate's address (`filesEmail`) to its files, for every member who may
 * upload. Each estate runs as its own app, and Void brings an app only the emails to its own address. Whoever sent it
 * hears of a refusal from their own mail server.
 */
export const receiveFilesEmail = async (message: Parameters<typeof parseEmail>[0]) => {
  // Void also brings what is sent to the address with a tag, such as answers to `+noreply`, which the app's own emails
  // come from.
  const estateId = await findEstate(message.to);

  if (estateId === null) {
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

  const userId = await findUploader(email, estateId);

  if (userId === null) {
    // The same answer to everyone, so it tells nobody who is a member.
    message.setReject("This address only takes files from the estate's members.");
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

const findEstate = async (address: string) => {
  const [estate] = await db
    .select({
      id: estates.id,
    })
    .from(estates)
    .innerJoin(estateGlobalSettings, eq(estateGlobalSettings.id, estates.estateGlobalSettingsId))
    .where(eq(estateGlobalSettings.filesEmail, address.toLowerCase()));

  return estate?.id ?? null;
};

/** Null unless the email is really from a member of the estate who may add files to it. */
const findUploader = async ({ headerLines }: ParsedEmail, estateId: number) => {
  const address = findAuthenticSender(headerLines);
  const user = address && (await findUserByProvidedEmail({ email: address }));

  // Whoever wrote an unverified address on an account may not be who has it.
  if (!user || !user.emailVerified) {
    return null;
  }

  const membership = await getActiveMembership(user.id);

  return membership?.estateId === estateId && hasSomePermission(membership, UPLOAD_FILES)
    ? user.id
    : null;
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
