import { z } from "zod";

/** Gemma writes: here, short texts in the shape it's asked for. It has no tools, so it can't do anything else. */
type GemmaRequest = {
  messages: Array<{
    role: "system" | "user";
    content:
      | string
      | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;
  }>;
  max_completion_tokens: number;
  temperature: number;
  chat_template_kwargs: { enable_thinking: boolean };
  response_format: {
    type: "json_schema";
    json_schema: { name: string; schema: z.core.JSONSchema.BaseSchema; strict: boolean };
  };
};

type Gemma = {
  /** Asked per call: in a Worker the environment only exists inside a request. */
  isOn: () => boolean;
  /** Gives the model's reply as JSON text, which is checked here. */
  run: (request: GemmaRequest, signal: AbortSignal) => Promise<string>;
};

let gemma: Gemma | undefined;

/** The app hands over `void/ai`, so packages never import `void/*`. */
export const setGemma = (next: Gemma) => {
  gemma = next;
};

export const isGemmaOn = () => gemma?.isOn() ?? false;

type AskGemmaOptions<Answer> = {
  instructions: string;
  /** What to read. It comes from outside, so it can say anything. */
  text: string;
  pictures?: ReadonlyArray<string>;
  answer: z.ZodType<Answer>;
  /** For each of the two tries. */
  timeLimitMs?: number;
};

/** Has Gemma read a text and answer in the shape of `answer`. Tried twice, since an answer sometimes runs on. */
export const askGemma = async <Answer>(options: AskGemmaOptions<Answer>) => {
  if (!gemma) {
    throw new Error("Gemma is not set. Call setGemma() at startup.");
  }

  const { run } = gemma;

  try {
    return await askOnce(run, options);
  } catch {
    return await askOnce(run, options);
  }
};

export type AskGemma = typeof askGemma;

const askOnce = async <Answer>(
  run: Gemma["run"],
  { instructions, text, pictures, answer, timeLimitMs = TIME_LIMIT_MS }: AskGemmaOptions<Answer>,
) => {
  const reply = await run(
    {
      messages: [
        { role: "system", content: `${instructions}\n\nAnswer with one line of JSON.` },
        {
          role: "user",
          content: pictures?.length
            ? [
                { type: "text", text },
                ...pictures.map((url) => ({ type: "image_url" as const, image_url: { url } })),
              ]
            : text,
        },
      ],
      max_completion_tokens: MAX_ANSWER_TOKENS,
      temperature: 0.2,
      chat_template_kwargs: { enable_thinking: false },
      response_format: {
        type: "json_schema",
        json_schema: { name: "answer", schema: z.toJSONSchema(answer), strict: true },
      },
    },
    AbortSignal.timeout(timeLimitMs),
  );

  const [choice] = ZReplySchema.parse(JSON.parse(reply)).choices;

  return answer.parse(JSON.parse(choice.message.content));
};

const ZReplySchema = z.object({
  choices: z.tuple(
    [
      z.object({
        message: z.object({
          content: z.string(),
        }),
      }),
    ],
    z.unknown(),
  ),
});

const MAX_ANSWER_TOKENS = 2000;
const TIME_LIMIT_MS = 25_000;
