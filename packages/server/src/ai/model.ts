import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { z } from "zod";

export type ModelPart =
  | {
      type: "text";
      text: string;
    }
  | {
      type: "image";
      mimeType: string;
      data: Uint8Array;
    };

export type ModelMessage = {
  role: "user" | "model";
  parts: Array<ModelPart>;
};

export type GeminiRequest = {
  systemInstruction: {
    parts: Array<{ text: string }>;
  };
  contents: Array<{
    role: "user" | "model";
    parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
  }>;
  generationConfig: {
    temperature: number;
    responseMimeType: "application/json";
    responseJsonSchema: unknown;
    thinkingConfig?: { thinkingLevel: "low" };
  };
};

/**
 * Sends a Gemini request and returns the raw response. Packages can't import `void/ai`, so the
 * route that owns the binding passes this in.
 */
export type RunModel = (request: GeminiRequest) => Promise<GeminiResponse>;

const BASE64_CHUNK_SIZE = 0x80_00;

const toBase64 = (data: Uint8Array) => {
  let binary = "";

  for (let offset = 0; offset < data.length; offset += BASE64_CHUNK_SIZE) {
    binary += String.fromCharCode(...data.subarray(offset, offset + BASE64_CHUNK_SIZE));
  }

  return btoa(binary);
};

type BuildGeminiRequestOptions = {
  system: string;
  messages: Array<ModelMessage>;
  schema: z.ZodType;
  temperature: number;
  hasLowThinking?: boolean;
};

export const buildGeminiRequest = ({
  system,
  messages,
  schema,
  temperature,
  hasLowThinking,
}: BuildGeminiRequestOptions): GeminiRequest => {
  return {
    systemInstruction: {
      parts: [{ text: system }],
    },
    contents: messages.map((message) => ({
      role: message.role,
      parts: message.parts.map((part) => {
        if (part.type === "text") {
          return { text: part.text };
        }

        return {
          inlineData: {
            mimeType: part.mimeType,
            data: toBase64(part.data),
          },
        };
      }),
    })),
    generationConfig: {
      temperature,
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(schema, { io: "input" }),
      thinkingConfig: hasLowThinking ? { thinkingLevel: "low" } : undefined,
    },
  };
};

const ZGeminiResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({
          parts: z.array(z.object({ text: z.string().optional() })),
        }),
      }),
    )
    .min(1),
});

export type GeminiResponse = z.infer<typeof ZGeminiResponseSchema>;

/**
 * Checks the shape of a raw `generateContent` reply. A reply without candidates, such as one the
 * safety filters blocked, is an error rather than an empty answer.
 */
export const parseGeminiResponse = (response: unknown): GeminiResponse => {
  const parsed = ZGeminiResponseSchema.safeParse(response);

  if (!parsed.success) {
    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: "The AI model returned no answer",
    });
  }

  return parsed.data;
};

export const extractModelText = (response: GeminiResponse) => {
  return response.candidates[0].content.parts.map((part) => part.text ?? "").join("");
};

type GenerateStructuredOptions<TSchema extends z.ZodType> = Omit<
  BuildGeminiRequestOptions,
  "schema"
> & {
  schema: TSchema;
  runModel: RunModel;
};

/**
 * Asks the model for JSON matching the schema and parses the answer with it. A reply that isn't
 * valid JSON for the schema fails the request: the model is the outside input here.
 */
export const generateStructured = async <TSchema extends z.ZodType>({
  runModel,
  schema,
  ...options
}: GenerateStructuredOptions<TSchema>): Promise<z.output<TSchema>> => {
  const response = await runModel(buildGeminiRequest({ ...options, schema }));
  const text = extractModelText(response);

  if (!text) {
    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: "The AI model returned no answer",
    });
  }

  let json: unknown;

  try {
    json = JSON.parse(text);
  } catch {
    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: "The AI model returned an invalid answer",
    });
  }

  const parsed = schema.safeParse(json);

  if (!parsed.success) {
    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: "The AI model returned an invalid answer",
    });
  }

  return parsed.data;
};
