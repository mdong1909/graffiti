import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { defineHandler } from "void";
import { getAuth } from "void/auth";

import { getAiResource } from "../../src/server/ai-access/resource";
import { answerMcp } from "../../src/server/mcp/answer-mcp";

const handler = defineHandler(
  async (c) => await answerMcp(getAuth(c), c.req.raw, getAiResource(getAppUrl())),
);

export const GET = handler;
export const POST = handler;
export const DELETE = handler;
