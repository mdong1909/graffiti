import { z } from "zod";

/** Clef-flash answers yes/no questions about a text and up to 4 pictures, each with how sure it is. It writes nothing. */
type ClefFlashRequest = {
  model: "clef-flash";
  state: string;
  images?: Array<string>;
  questions: Record<string, { type: "noul"; instructions: string }>;
};

type ClefFlash = {
  /** Asked per call: in a Worker the environment only exists inside a request. */
  isOn: () => boolean;
  /** Gives the model's answer as JSON text, which is checked here. */
  run: (request: ClefFlashRequest) => Promise<string>;
};

let clefFlash: ClefFlash | undefined;

/** The app hands over `void/ai`, so packages never import `void/*`. */
export const setClefFlash = (next: ClefFlash) => {
  clefFlash = next;
};

export const isClefFlashOn = () => clefFlash?.isOn() ?? false;

type Questions = {
  text: string;
  /** JPEGs as data URLs. */
  pictures: ReadonlyArray<string>;
  /** By an id of the caller's. */
  questions: ReadonlyMap<string, string>;
};

/** How likely the answer to each question is yes, from 0 to 1, by the question's id. */
export const askClefFlash = async ({ text, pictures, questions }: Questions) => {
  if (!clefFlash) {
    throw new Error("Clef-flash is not set. Call setClefFlash() at startup.");
  }

  const { run } = clefFlash;
  const asked = [...questions];
  const scores = new Map<string, number>();

  for (let start = 0; start < asked.length; start += MAX_QUESTIONS) {
    const batch = asked.slice(start, start + MAX_QUESTIONS);

    const { answers } = ZAnswerSchema.parse(
      JSON.parse(
        await run({
          model: "clef-flash",
          state: text,
          ...(pictures.length > 0 && { images: [...pictures] }),
          questions: Object.fromEntries(
            batch.map(([, instructions], index) => [`q${index}`, { type: "noul", instructions }]),
          ),
        }),
      ),
    );

    for (const [index, [id]] of batch.entries()) {
      const answer = answers[`q${index}`];

      if (!answer) {
        throw new Error("Clef-flash left a question out of its answer");
      }

      scores.set(id, answer.noul);
    }
  }

  return scores;
};

export type AskClefFlash = typeof askClefFlash;

const MAX_QUESTIONS = 64;

const ZAnswerSchema = z.object({
  answers: z.record(
    z.string(),
    z.object({
      noul: z.number().min(0).max(1),
    }),
  ),
});
