import { logger } from "@graffiti/shared/utils/logger.ts";
import { z } from "zod";

import type { RenderedPageImage } from "~/utils/render-envelope-page-images";
import { buildDetectFormData } from "~/utils/render-envelope-page-images";

import { ZNormalizedFieldWithContextSchema } from "../../shared/ai/detect-fields.types";
import type { TDetectFieldsRequest } from "../../shared/ai/detect-fields.types";

// Stream event schemas
const ZProgressEventSchema = z.object({
  type: z.literal("progress"),
  pagesProcessed: z.number(),
  totalPages: z.number(),
  fieldsDetected: z.number(),
});

const ZKeepaliveEventSchema = z.object({
  type: z.literal("keepalive"),
});

const ZErrorEventSchema = z.object({
  type: z.literal("error"),
  message: z.string(),
  status: z.number().optional(),
});

const ZCompleteEventSchema = z.object({
  type: z.literal("complete"),
  fields: z.array(ZNormalizedFieldWithContextSchema),
});

const ZStreamEventSchema = z.discriminatedUnion("type", [
  ZProgressEventSchema,
  ZKeepaliveEventSchema,
  ZErrorEventSchema,
  ZCompleteEventSchema,
]);

export type DetectFieldsProgressEvent = z.infer<typeof ZProgressEventSchema>;
type DetectFieldsCompleteEvent = z.infer<typeof ZCompleteEventSchema>;

const ZApiErrorResponseSchema = z.object({
  error: z.string(),
});

export class AiApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "AiApiError";
  }
}

export type DetectFieldsOptions = {
  request: Omit<TDetectFieldsRequest, "pages">;
  pageImages: Array<RenderedPageImage>;
  onProgress?: (event: DetectFieldsProgressEvent) => void;
  onComplete: (event: DetectFieldsCompleteEvent) => void;
  onError: (error: AiApiError) => void;
  signal?: AbortSignal;
};

/**
 * Detect fields from an envelope using AI with streaming support.
 */
export const detectFields = async ({
  request,
  pageImages,
  onProgress,
  onComplete,
  onError,
  signal,
}: DetectFieldsOptions): Promise<void> => {
  const response = await fetch("/api/ai/detect-fields", {
    method: "POST",
    body: buildDetectFormData(request, pageImages),
    signal,
  });

  // Handle non-streaming error responses (auth failures, etc.)
  if (!response.ok) {
    const text = await response.text();

    try {
      const parsed = ZApiErrorResponseSchema.parse(JSON.parse(text));

      throw new AiApiError(parsed.error, response.status);
    } catch (error) {
      if (error instanceof AiApiError) {
        throw error;
      }

      throw new AiApiError("Failed to detect fields", response.status);
    }
  }

  // Handle streaming response
  const reader: ReadableStreamDefaultReader<Uint8Array> | undefined = response.body?.getReader();

  if (!reader) {
    throw new AiApiError("No response body", 500);
  }

  const decoder = new TextDecoder();
  let buffer = "";

  try {
    let done = false;

    while (!done) {
      const result = await reader.read();
      done = result.done;

      if (done) {
        break;
      }

      const value = result.value;

      buffer += decoder.decode(value, { stream: true });

      // Process complete lines
      const lines = buffer.split("\n");
      buffer = lines.pop() || ""; // Keep incomplete line in buffer

      for (const line of lines) {
        if (!line.trim()) {
          continue;
        }

        try {
          const event = ZStreamEventSchema.parse(JSON.parse(line));

          switch (event.type) {
            case "progress":
              onProgress?.(event);
              break;
            case "keepalive":
              // Ignore keepalive, it's just to prevent timeout
              break;
            case "error":
              onError(new AiApiError(event.message, event.status ?? 500));
              return;
            case "complete":
              onComplete(event);
              return;
          }
        } catch {
          // Ignore malformed lines
          logger.warn({ line }, "Failed to parse stream event");
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
};
