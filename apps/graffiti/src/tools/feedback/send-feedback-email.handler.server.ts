import { attachmentsFitInMessage } from "@graffiti/email/attachment-size";
import { sendMail } from "@graffiti/email/mailer";
import { FeedbackEmailTemplate } from "@graffiti/email/templates/feedback";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { readFeedbackContext } from "@graffiti/shared/feedback/feedback.ts";
import { FEEDBACK_KIND_LABELS } from "@graffiti/shared/feedback/labels.ts";
import { eq } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../db/client";
import { feedback, feedbackFiles } from "../../../db/schema/index";
import type { TSendFeedbackEmailJobDefinition } from "./send-feedback-email.server";

/** Who reads feedback. Nothing in the app shows it. */
export const FEEDBACK_EMAIL = "mdong185@gmail.com";

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** Between looks for the files. Together they last as long as files may still be added (`FILE_WINDOW_MS`). */
const FILE_WAITS_MS = [
  3 * SECOND,
  10 * SECOND,
  17 * SECOND,
  30 * SECOND,
  1 * MINUTE,
  2 * MINUTE,
  5 * MINUTE,
  10 * MINUTE,
  11 * MINUTE,
];

/** More than the longest message and everything sent with it come to. */
const BODY_ALLOWANCE_BYTES = 200_000;

type RunOptions = {
  payload: TSendFeedbackEmailJobDefinition;
  io: JobRunIO;
};

export const run = async ({ payload, io }: RunOptions) => {
  const { feedbackId, fileCount } = payload;

  await waitForFiles({ feedbackId, fileCount, io });

  const sent = await db.query.feedback.findFirst({
    where: eq(feedback.id, feedbackId),
    with: {
      sender: {
        columns: {
          name: true,
          email: true,
        },
      },
      files: {
        orderBy: [feedbackFiles.id],
      },
    },
  });

  if (!sent) {
    return;
  }

  const { sender } = sent;
  const { groups, tooLarge } = groupFilesForEmails(sent.files);
  const {
    device,
    trail = [],
    failures = [],
    consoleErrors = [],
    build,
  } = readFeedbackContext(sent.context);
  const kind = FEEDBACK_KIND_LABELS[sent.kind].label;
  const senderName = toOneLine(sender.name || sender.email);

  for (const [index, files] of groups.entries()) {
    await io.runTask(`send-feedback-email-${index + 1}`, async () => {
      const part = groups.length > 1 ? ` (${index + 1} of ${groups.length})` : "";

      await sendMail({
        to: FEEDBACK_EMAIL,
        replyTo: sender.email,
        subject: `${kind} from ${senderName}${part}`,
        react: createElement(FeedbackEmailTemplate, {
          assetBaseUrl: getAppUrl(),
          kind,
          message: sent.message,
          senderName,
          senderEmail: sender.email,
          page: sent.page && {
            title: sent.page.title,
            url: isAppPath(sent.page.path) ? `${getAppUrl()}${sent.page.path}` : null,
          },
          section: sent.section?.title ?? null,
          trail: trail.map(({ title }) => title),
          device: device ? Object.values(device.facts) : [],
          errors: [
            ...failures.map(({ where, message, reference }) =>
              [where, message, reference && `(${reference})`].filter(Boolean).join(" "),
            ),
            ...consoleErrors,
          ],
          version: build?.commit ?? null,
          missingFileCount: Math.max(0, fileCount - sent.files.length),
          tooLargeFiles: tooLarge.map(({ name, size }) => `${name} (${formatMegabytes(size)})`),
        }),
        attachments: await readFiles(files),
      });
    });
  }
};

type WaitForFilesOptions = {
  feedbackId: string;
  fileCount: number;
  io: JobRunIO;
};

/** Files arrive after the message. Some never do, so past the last wait it goes without them. */
const waitForFiles = async ({ feedbackId, fileCount, io }: WaitForFilesOptions) => {
  for (const [index, wait] of FILE_WAITS_MS.entries()) {
    const arrived = await io.runTask(
      `count-files-${index + 1}`,
      async () => await db.$count(feedbackFiles, eq(feedbackFiles.feedbackId, feedbackId)),
    );

    if (arrived >= fileCount) {
      return;
    }

    await io.wait(`wait-for-files-${index + 1}`, wait);
  }
};

type StoredFile = {
  name: string;
  type: string;
  size: number;
  storageKey: string;
};

/**
 * The files each email carries, since one holds 5 MB in all. There is always a first email, with no
 * files when none fit.
 */
export const groupFilesForEmails = <File extends { size: number }>(files: ReadonlyArray<File>) => {
  const groups: Array<Array<File>> = [[]];
  const tooLarge: Array<File> = [];

  for (const file of files) {
    if (!isWithinOneEmail([file])) {
      tooLarge.push(file);
      continue;
    }

    const group = groups.find((each) => isWithinOneEmail([...each, file]));

    if (group) {
      group.push(file);
    } else {
      groups.push([file]);
    }
  }

  return { groups, tooLarge };
};

const isWithinOneEmail = (files: ReadonlyArray<{ size: number }>) =>
  attachmentsFitInMessage({
    attachmentByteLengths: files.map(({ size }) => size),
    bodyByteLength: BODY_ALLOWANCE_BYTES,
  });

const readFiles = async (files: ReadonlyArray<StoredFile>) => {
  const storage = getStorageProvider();

  return await Promise.all(
    files.map(async ({ name, type, storageKey }) => {
      const content = await storage.getFile(storageKey);

      if (!content) {
        throw new Error(`Feedback file ${storageKey} is missing from storage.`);
      }

      return {
        filename: toOneLine(name),
        content,
        contentType: type,
      };
    }),
  );
};

// Names come from the sender, and a line break in a subject or a file name would make the email invalid.
const toOneLine = (text: string) => text.replaceAll(/\p{Cc}+/gu, " ").trim();

// The path is whatever the sender's request said, so only one inside this app becomes a link.
const isAppPath = (path: string) => /^\/(?![/\\])/.test(path);

const formatMegabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
