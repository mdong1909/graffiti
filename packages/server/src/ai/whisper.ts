import { base64 } from "@graffiti/shared/base64.ts";
import { z } from "zod";

/** Whisper writes down what is said in a recording. */
type WhisperRequest = {
  /** Base64. */
  audio: string;
  task: "transcribe";
  language: string;
  vad_filter: boolean;
  condition_on_previous_text: boolean;
  initial_prompt?: string;
};

type Whisper = {
  /** Asked per call: in a Worker the environment only exists inside a request. */
  isOn: () => boolean;
  /** Gives the model's reply as JSON text, which is checked here. */
  run: (request: WhisperRequest, signal: AbortSignal) => Promise<string>;
};

let whisper: Whisper | undefined;

/** The app hands over `void/ai`, so packages never import `void/*`. */
export const setWhisper = (next: Whisper) => {
  whisper = next;
};

export const isWhisperOn = () => whisper?.isOn() ?? false;

type AskWhisperOptions = {
  audio: Uint8Array;
  /** Names that may come up, which it then spells the same way. */
  names: ReadonlyArray<string>;
};

/** What was said, or an empty text when it heard no one. */
export const askWhisper = async ({ audio, names }: AskWhisperOptions) => {
  if (!whisper) {
    throw new Error("Whisper is not set. Call setWhisper() at startup.");
  }

  const prompt = names.join(". ").slice(0, MAX_PROMPT);

  const reply = await whisper.run(
    {
      audio: base64.encode(audio),
      task: "transcribe",
      language: "en",
      // Both keep it from making words up, which it does when nobody is speaking.
      vad_filter: true,
      condition_on_previous_text: false,
      ...(prompt !== "" && { initial_prompt: prompt }),
    },
    AbortSignal.timeout(TIME_LIMIT_MS),
  );

  return ZReplySchema.parse(JSON.parse(reply)).text.trim();
};

export type AskWhisper = typeof askWhisper;

const ZReplySchema = z.object({
  text: z.string(),
});

// It reads only the last 224 tokens of a prompt, about this many characters.
const MAX_PROMPT = 800;
const TIME_LIMIT_MS = 60_000;
