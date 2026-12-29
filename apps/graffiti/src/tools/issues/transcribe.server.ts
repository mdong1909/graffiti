import { isWhisperOn } from "@graffiti/server/ai/whisper.ts";
import type { AskWhisper } from "@graffiti/server/ai/whisper.ts";
import { isRecording, MAX_RECORDING_BYTES } from "@graffiti/shared/audio/recording.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";

import { transcribeRateLimit } from "../../server/rate-limit/rate-limits";
import { findIssues } from "./find-issues.server";
import { requireIssuesMembership } from "./require-issues-team.server";

type TranscribeOptions = {
  userId: number;
  audio: Uint8Array;
  ask: AskWhisper;
};

/** Writes down what someone said about the issues, for them to check. Neither the recording nor the words are kept. */
export const transcribe = async ({ userId, audio, ask }: TranscribeOptions) => {
  const member = await requireIssuesMembership(userId, "issues.update");

  if (audio.length > MAX_RECORDING_BYTES || !isRecording(audio)) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "Not a recording, or too long a one",
      userMessage: "That recording can’t be read.",
    });
  }

  if (!isWhisperOn()) {
    throw new AppError(AppErrorCode.NOT_SETUP, {
      message: "The AI is off",
      userMessage: "The AI is off here.",
    });
  }

  const { isLimited } = await transcribeRateLimit.check({
    ip: undefined,
    identifier: String(userId),
  });

  if (isLimited) {
    throw new AppError(AppErrorCode.TOO_MANY_REQUESTS, {
      message: "Too many recordings today",
      userMessage: "You’ve recorded a lot today. Try again tomorrow, or type it.",
    });
  }

  const issues = await findIssues({ member, viewerId: userId, now: new Date() });
  const names = issues
    .filter(({ status }) => status !== IssueStatus.DONE)
    .map(({ title }) => title);

  const text = await ask({ audio, names }).catch((error: unknown) => {
    // Only the kind of error: a message can quote what was said.
    logger.error(
      { reason: error instanceof Error ? error.name : "unknown" },
      "The AI failed to write down a recording",
    );

    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: "The AI failed to write down a recording",
      userMessage: "The AI couldn’t write it down. Try again.",
    });
  });

  if (text === "") {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Nobody spoke in the recording",
      userMessage: "It heard no words. Record it again, closer to the microphone.",
    });
  }

  return text;
};
