import type { HonoCscEnv } from "@graffiti/server/signing/csc/hono/context.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { Hono } from "hono";
import { defineHandler } from "void";

import { csc } from "~/tools/esignature/signing/csc/hono/index.server";

import { getRequestInfo } from "../../../src/server/request-state";

// The CSC sub-app expects the host to set `logger` on every request before it runs, and it matches
// paths relative to its mount point.
const app = new Hono<HonoCscEnv>().basePath("/api/csc");

app.use(async (c, next) => {
  const { requestId, requestMetadata } = getRequestInfo();

  c.set(
    "logger",
    logger.child({
      requestId,
      requestPath: c.req.path,
      ipAddress: requestMetadata.ipAddress,
      userAgent: requestMetadata.userAgent,
    }),
  );

  await next();
});

app.route("/", csc);

const handler = defineHandler((c) => app.fetch(c.req.raw, c.env, c.executionCtx));

export const GET = handler;
export const POST = handler;
