import { sendFile } from "@graffiti/shared/upload/sendFile.ts";
import { z } from "zod";

/** Has the AI write down a recording, and gives the words. */
export const sendRecording = async (file: File, signal: AbortSignal) => {
  const { text } = await sendFile("/api/issues/transcribe", {
    file,
    signal,
    failure: "Couldn’t write it down. Try again.",
    answer: ZTranscriptSchema,
  });

  return text;
};

const ZTranscriptSchema = z.object({
  text: z.string(),
});
