import { z } from "zod";

import type { FileUploadContext } from "../../upload/fileUploads.ts";
import { sendFile } from "../../upload/sendFile.ts";
import { feedbackReceiptSchema } from "../feedback.ts";
import type { FeedbackReceipt, FeedbackReport } from "../feedback.ts";

/**
 * The composer's `send` and `attach` (`FeedbackHost`) for an app whose own server takes the
 * report: `POST /api/feedback` and `POST /api/feedback/<id>`. An outside app's server passes them
 * on to Graffiti's board (`relayFeedback` and `relayFeedbackFile` in `@graffiti/shared/connect/app`);
 * Graffiti sends its own reports through fate and attaches files the same way.
 */

const FeedbackAnswer = z.union([feedbackReceiptSchema, z.object({ error: z.string() })]);

/** Sends the report to the app's own `/api/feedback`: where it went, or why not. */
export async function sendFeedbackToServer(
  report: FeedbackReport,
): Promise<FeedbackReceipt | { error: string }> {
  try {
    const response = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(report),
    });
    const answer = FeedbackAnswer.safeParse(await response.json());
    return answer.success ? answer.data : { error: "" };
  } catch {
    return { error: "You seem to be offline." };
  }
}

/**
 * Attaches one file to the sent report through the app's own `/api/feedback/<id>`, as a
 * `useFileUploads` send: it counts bytes, and fails with the server's reason.
 */
export async function attachFeedbackFile(
  receipt: FeedbackReceipt,
  file: File,
  screenshot: boolean,
  { signal, progress }: FileUploadContext,
): Promise<null> {
  await sendFile(`/api/feedback/${encodeURIComponent(receipt.id)}`, {
    file,
    body: "file",
    fields: screenshot ? { screenshot: "1" } : {},
    answer: z.object({ n: z.number() }),
    signal,
    progress,
    failure: "It wasn’t attached. Try again.",
  });
  return null;
}
