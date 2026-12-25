import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  isFeedbackId,
  MAX_FEEDBACK_FILE_BYTES,
  MAX_FEEDBACK_FILES,
  MAX_SCREENSHOTS,
  newFeedbackId,
} from "@graffiti/shared/feedback/feedback.ts";
import type { FeedbackReport } from "@graffiti/shared/feedback/feedback.ts";
import { sniffFeedbackFile } from "@graffiti/shared/feedback/files.ts";
import { and, eq, inArray, lte } from "drizzle-orm";

import { db } from "../../../db/client";
import { feedback, feedbackFiles } from "../../../db/schema/index";
import { feedbackRateLimit } from "../../server/rate-limit/rate-limits";

/** How long after sending its sender may still add files, so a slow upload finishes. */
const FILE_WINDOW_MS = 30 * 60 * 1000;

/** How long files are kept, since screenshots may show private things. */
const FILE_RETENTION_DAYS = 90;

const ID_ATTEMPTS = 3;

/**
 * Stores what someone sent and returns its id. Sending the same id again stores nothing new.
 */
export const sendFeedback = async (senderId: number, report: FeedbackReport): Promise<string> => {
  if (report.id !== undefined && (await findSentFeedback(report.id, senderId))) {
    return report.id;
  }

  const { isLimited } = await feedbackRateLimit.check({
    ip: undefined,
    identifier: String(senderId),
  });

  if (isLimited) {
    throw new AppError(AppErrorCode.TOO_MANY_REQUESTS, {
      message: "You’ve sent a lot of feedback today. Try again tomorrow.",
    });
  }

  let id = report.id ?? newFeedbackId();

  for (let attempt = 0; attempt < ID_ATTEMPTS; attempt++) {
    const [stored] = await db
      .insert(feedback)
      .values({
        id,
        kind: report.kind,
        message: report.message,
        page: report.page,
        section: report.section,
        context: report.context,
        senderId,
      })
      .onConflictDoNothing()
      .returning({
        id: feedback.id,
      });

    // A conflict is this same send arriving twice at once, or someone else's feedback with the same six characters.
    if (stored || (await findSentFeedback(id, senderId))) {
      return id;
    }

    id = newFeedbackId();
  }

  throw new Error("Couldn’t pick an id for the feedback.");
};

const findSentFeedback = async (id: string, senderId: number) =>
  await db.query.feedback.findFirst({
    where: and(eq(feedback.id, id), eq(feedback.senderId, senderId)),
    with: {
      files: true,
    },
  });

type NewFeedbackFile = {
  feedbackId: string;
  senderId: number;
  name: string;
  bytes: Uint8Array<ArrayBuffer>;
  isScreenshot: boolean;
  now: Date;
};

/**
 * Adds a file to feedback its sender just sent, and returns the file's id. Its type is what the bytes show.
 */
export const addFeedbackFile = async ({
  feedbackId,
  senderId,
  name,
  bytes,
  isScreenshot,
  now,
}: NewFeedbackFile): Promise<number> => {
  const sent = isFeedbackId(feedbackId) ? await findSentFeedback(feedbackId, senderId) : undefined;

  if (!sent) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "No feedback with that ID.",
    });
  }

  if (now.getTime() - sent.createdAt.getTime() > FILE_WINDOW_MS) {
    throw refusedFile("Files can only be added as feedback is sent.");
  }

  assertRoomForFile(sent.files, isScreenshot);

  if (bytes.byteLength > MAX_FEEDBACK_FILE_BYTES) {
    throw refusedFile("Files can be up to 25 MB.");
  }

  const sniffed = sniffFeedbackFile(bytes, name);

  if (!sniffed.ok) {
    throw refusedFile(sniffed.problem);
  }

  const storage = getStorageProvider();

  const { key } = await storage.uploadFile({
    name: `feedback.${sniffed.extension}`,
    type: sniffed.type,
    body: bytes,
  });

  try {
    return await db.transaction(async (tx) => {
      // One file at a time, so files sent at once can't pass the limits together.
      await tx
        .select({ id: feedback.id })
        .from(feedback)
        .where(eq(feedback.id, feedbackId))
        .for("update");

      const files = await tx
        .select({ isScreenshot: feedbackFiles.isScreenshot })
        .from(feedbackFiles)
        .where(eq(feedbackFiles.feedbackId, feedbackId));

      assertRoomForFile(files, isScreenshot);

      const [stored] = await tx
        .insert(feedbackFiles)
        .values({
          feedbackId,
          storageKey: key,
          name: name.slice(0, 200),
          type: sniffed.type,
          size: bytes.byteLength,
          isScreenshot,
        })
        .returning({
          id: feedbackFiles.id,
        });

      return stored.id;
    });
  } catch (error) {
    await storage.deleteFile(key);

    throw error;
  }
};

const assertRoomForFile = (files: Array<{ isScreenshot: boolean }>, isScreenshot: boolean) => {
  if (files.length >= MAX_FEEDBACK_FILES) {
    throw refusedFile(`Feedback can have ${MAX_FEEDBACK_FILES} files.`);
  }

  if (isScreenshot && files.filter((file) => file.isScreenshot).length >= MAX_SCREENSHOTS) {
    throw refusedFile(`Feedback can have ${MAX_SCREENSHOTS} screenshots.`);
  }
};

const refusedFile = (message: string) =>
  new AppError(AppErrorCode.INVALID_REQUEST, {
    message,
  });

/** Deletes up to `limit` files past `FILE_RETENTION_DAYS`, oldest first, and returns how many it deleted. */
export const deleteOldFeedbackFiles = async (now: Date, limit: number): Promise<number> => {
  const cutoff = new Date(now.getTime() - FILE_RETENTION_DAYS * 24 * 60 * 60 * 1000);

  const due = await db.query.feedbackFiles.findMany({
    where: lte(feedbackFiles.createdAt, cutoff),
    orderBy: [feedbackFiles.createdAt, feedbackFiles.id],
    limit,
  });

  if (due.length === 0) {
    return 0;
  }

  const storage = getStorageProvider();

  // The stored files first: if one fails, its row is still here for the next run to try again.
  for (const file of due) {
    await storage.deleteFile(file.storageKey);
  }

  await db.transaction(async (tx) => {
    await tx
      .update(feedback)
      .set({
        filesDeletedAt: now,
      })
      .where(
        inArray(
          feedback.id,
          due.map((file) => file.feedbackId),
        ),
      );

    await tx.delete(feedbackFiles).where(
      inArray(
        feedbackFiles.id,
        due.map((file) => file.id),
      ),
    );
  });

  return due.length;
};
