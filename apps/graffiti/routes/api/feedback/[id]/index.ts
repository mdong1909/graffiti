import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { MAX_FEEDBACK_FILE_BYTES } from "@graffiti/shared/feedback/feedback.ts";
import { defineHandler } from "void";
import { requireAuth } from "void/auth";

import { rateLimitMiddleware } from "~/server/rate-limit";
import { feedbackFileRateLimit } from "~/server/rate-limit/rate-limits";
import { getActiveMembership } from "~/server/team/get-active-team";
import { addFeedbackFile } from "~/tools/feedback/storage.server";

/**
 * Adds one file to feedback the viewer just sent: the bare file as the body, its name in the query, and
 * `screenshot=1` for a screenshot (`attachFeedbackFile` in `packages/shared/src/feedback/client/relay.ts`). Answers
 * `{ n }`, or `{ error }` in words the form shows.
 */
export const POST = defineHandler(rateLimitMiddleware(feedbackFileRateLimit), async (c) => {
  const user = requireAuth(c);

  if (!(await getActiveMembership(Number(user.id)))) {
    return c.json({ error: "Not authorized to perform this action." }, 403);
  }

  const name = c.req.query("name");
  const contentLength = c.req.header("content-length");

  if (!name || contentLength === undefined) {
    return c.json({ error: "Couldn’t read that file. Attach it again." }, 400);
  }

  // Before the body is read, so a larger one is never held in memory.
  if (!(Number(contentLength) <= MAX_FEEDBACK_FILE_BYTES)) {
    return c.json({ error: "Files can be up to 25 MB." }, 413);
  }

  try {
    const n = await addFeedbackFile({
      feedbackId: c.req.param("id") ?? "",
      senderId: Number(user.id),
      name,
      bytes: new Uint8Array(await c.req.arrayBuffer()),
      isScreenshot: c.req.query("screenshot") === "1",
      now: new Date(),
    });

    return c.json({ n });
  } catch (error) {
    if (!(error instanceof AppError)) {
      throw error;
    }

    return c.json({ error: error.message }, error.code === AppErrorCode.NOT_FOUND ? 404 : 400);
  }
});
