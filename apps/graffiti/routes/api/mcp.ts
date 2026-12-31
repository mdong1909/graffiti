import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { defineHandler } from "void";

import { getAiResource } from "../../src/server/ai-access/resource";
import { pointToMcpAddress } from "../../src/server/mcp/point-to-address";

const handler = defineHandler((c) => pointToMcpAddress(c.req.method, getAiResource(getAppUrl())));

export const GET = handler;
export const POST = handler;
