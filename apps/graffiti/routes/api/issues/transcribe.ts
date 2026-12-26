import { askWhisper } from "@graffiti/server/ai/whisper.ts";
import { MAX_RECORDING_BYTES } from "@graffiti/shared/audio/recording.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { defineHandler } from "void";
import { requireAuth } from "void/auth";

import { hasActivePermission } from "~/server/team/get-active-team";
import { transcribe } from "~/tools/issues/transcribe.server";

/** Writes down one recording, `file`, and answers with its `text`. */
export const POST = defineHandler(async (c) => {
  const userId = Number(requireAuth(c).id);

  // Before the body is read. `transcribe` asks again.
  if (!(await hasActivePermission(userId, "issues.update"))) {
    return c.json({ error: "Not authorized to perform this action." }, 403);
  }

  // With room for the form around it.
  if (Number(c.req.header("content-length") ?? 0) > MAX_RECORDING_BYTES + megabytesToBytes(1)) {
    return c.json({ error: "That recording is too long." }, 413);
  }

  const body = await c.req.parseBody().catch(() => null);
  const file = body?.file;

  if (!(file instanceof File)) {
    return c.json({ error: 'Expected a "file" field' }, 400);
  }

  try {
    const audio = new Uint8Array(await file.arrayBuffer());

    return c.json({ text: await transcribe({ userId, audio, ask: askWhisper }) });
  } catch (error) {
    if (!(error instanceof AppError)) {
      throw error;
    }

    return c.json({ error: error.userMessage ?? "Couldn’t write it down. Try again." }, 400);
  }
});
