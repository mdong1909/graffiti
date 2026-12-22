import type { RunModel } from "@graffiti/server/ai/model.ts";
import { parseGeminiResponse } from "@graffiti/server/ai/model.ts";
import type { PageImage } from "@graffiti/shared/ai/page-images.ts";
import { MAX_PAGE_IMAGES, PAGE_IMAGE_MIME_TYPE } from "@graffiti/shared/ai/page-images.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { CloudContext } from "void";
import { ai } from "void/ai";
import { requireAuth } from "void/auth";
import { UsageLimit } from "void/limits";
import { logger } from "void/log";
import type { z } from "zod";

import { getTeamById } from "../../../server/team/get-team";

// The model S7 targets: Gemini through Cloudflare AI Gateway, which `void/ai` routes with the
// platform's credentials. Swap the ID here to change the model for every detector.
const AI_MODEL = "google/gemini-3-flash-preview";

const KEEPALIVE_INTERVAL_MS = 5000;

type PageMeta = Pick<PageImage, "envelopeItemId" | "pageNumber" | "width" | "height">;

const runModel: RunModel = async (request) => {
  return parseGeminiResponse(await ai.run(AI_MODEL, request));
};

/**
 * The detect routes take multipart bodies: a `payload` JSON string and one `pages` file per entry
 * of `payload.pages`, in the same order.
 */
const parseDetectRequest = async <TSchema extends z.ZodType<{ pages: Array<PageMeta> }>>(
  request: Request,
  schema: TSchema,
): Promise<{ payload: z.output<TSchema>; pageImages: Array<PageImage> }> => {
  const formData = await request.formData();
  const rawPayload = formData.get("payload");

  if (typeof rawPayload !== "string") {
    throw new AppError(AppErrorCode.INVALID_BODY, { message: "Missing payload" });
  }

  let json: unknown;

  try {
    json = JSON.parse(rawPayload);
  } catch {
    throw new AppError(AppErrorCode.INVALID_BODY, { message: "Invalid payload" });
  }

  const parsed = schema.safeParse(json);

  if (!parsed.success) {
    throw new AppError(AppErrorCode.INVALID_BODY, { message: "Invalid payload" });
  }

  const payload = parsed.data;
  const files = formData
    .getAll("pages")
    .filter((value): value is File => typeof value !== "string");

  if (files.length !== payload.pages.length || files.length > MAX_PAGE_IMAGES) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "Page images do not match the payload",
    });
  }

  if (files.some((file) => file.type !== PAGE_IMAGE_MIME_TYPE)) {
    throw new AppError(AppErrorCode.INVALID_BODY, { message: "Page images must be JPEG" });
  }

  const pageImages: Array<PageImage> = await Promise.all(
    payload.pages.map(async (meta, index) => ({
      ...meta,
      image: new Uint8Array(await files[index].arrayBuffer()),
    })),
  );

  return { payload, pageImages };
};

type DetectRequest = {
  envelopeId: string;
  teamId: number;
  pages: Array<PageMeta>;
};

type StreamDetectionOptions<TSchema extends z.ZodType<DetectRequest>, TResult> = {
  c: CloudContext;
  name: string;
  schema: TSchema;
  detect: (options: {
    userId: number;
    teamId: number;
    payload: z.output<TSchema>;
    pageImages: Array<PageImage>;
    runModel: RunModel;
    onProgress: (progress: object) => void;
  }) => Promise<TResult>;
  toCompleteEvent: (result: TResult) => object;
  getResultCount: (result: TResult) => number;
};

/**
 * Authorises the request, then streams NDJSON events (`progress`, `keepalive`, `complete`,
 * `error`) while the detector works. Failures before streaming start answer with a JSON error.
 */
export const streamDetection = async <TSchema extends z.ZodType<DetectRequest>, TResult>({
  c,
  name,
  schema,
  detect,
  toCompleteEvent,
  getResultCount,
}: StreamDetectionOptions<TSchema, TResult>) => {
  try {
    const { payload, pageImages } = await parseDetectRequest(c.req.raw, schema);
    const user = requireAuth(c);
    const userId = Number(user.id);

    const team = await getTeamById({
      userId,
      teamId: payload.teamId,
    }).catch(() => null);

    if (!team || !hasPermission(team.currentTeamRole, "esignature.send")) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: "You do not have access to this team",
      });
    }

    if (!team.teamSettings.aiFeaturesEnabled) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: "AI features are not enabled for this team",
      });
    }

    logger.info(`ai.${name}.start`, {
      envelopeId: payload.envelopeId,
      userId,
      teamId: team.id,
    });

    const encoder = new TextEncoder();

    const body = new ReadableStream<Uint8Array>({
      start: async (controller) => {
        const writeEvent = (event: object) => {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        };

        const interval = setInterval(() => {
          writeEvent({ type: "keepalive" });
        }, KEEPALIVE_INTERVAL_MS);

        try {
          const result = await detect({
            userId,
            teamId: team.id,
            payload,
            pageImages,
            runModel,
            onProgress: (progress) => {
              writeEvent({ type: "progress", ...progress });
            },
          });

          logger.info(`ai.${name}.complete`, {
            envelopeId: payload.envelopeId,
            userId,
            teamId: team.id,
            resultCount: getResultCount(result),
          });

          writeEvent(toCompleteEvent(result));
        } catch (error) {
          logger.error(`ai.${name}.error`, { error: String(error) });

          if (error instanceof UsageLimit) {
            writeEvent({
              type: "error",
              status: 429,
              message: "AI usage limit reached. Try again later.",
            });
          } else {
            writeEvent({
              type: "error",
              message: error instanceof AppError ? error.message : `Failed to run ${name}`,
            });
          }
        } finally {
          clearInterval(interval);
          controller.close();
        }
      },
    });

    return new Response(body, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof UsageLimit) {
      return c.json({ error: "AI usage limit reached. Try again later." }, 429);
    }

    if (error instanceof AppError) {
      const { status, body } = AppError.toRestAPIError(error);

      return c.json(body, status);
    }

    throw error;
  }
};
