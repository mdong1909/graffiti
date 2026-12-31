import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler } from "@modelcontextprotocol/server";

import { findLiveConnection, getAiMembership } from "../ai-access/connections";
import { AI_READ_SCOPE } from "../ai-access/resource";
import { aiRequestRateLimit } from "../rate-limit/rate-limits";
import { createGraffitiMcpServer } from "./graffiti-mcp-server";

type McpAuth = Parameters<typeof requireMcpAuth>[0];

/**
 * Answers one request from an AI app. Only its key counts, never a session cookie, so a web page can't ask in the name
 * of whoever is signed in. The key alone isn't enough either: the connection, the person's membership and the estate's
 * switch are looked up on every request, so ending any of them works at once.
 */
export const answerMcp = async (auth: McpAuth, request: Request, resource: string) => {
  const answer = requireMcpAuth(
    auth,
    async (_, claims) => {
      const userId = Number(claims.sub);
      const clientId = String(claims.azp);
      const now = new Date();

      const [connection, membership] = await Promise.all([
        findLiveConnection({ userId, clientId }, now),
        getAiMembership(userId),
      ]);

      if (!connection || !membership) {
        return askToConnectAgain(resource);
      }

      const { isLimited, reset } = await aiRequestRateLimit.check({
        ip: undefined,
        identifier: String(userId),
      });

      if (isLimited) {
        return askToSlowDown(Math.ceil((reset.getTime() - now.getTime()) / 1000));
      }

      const handler = createMcpHandler(() =>
        createGraffitiMcpServer({ connection, membership, now }),
      );

      return await handler.fetch(request);
    },
    {
      resource,
      requiredScopes: [AI_READ_SCOPE],
    },
  );

  return await answer(request);
};

/** The answer that makes an AI app send its person through sign-in and the Allow screen again. */
const askToConnectAgain = (resource: string) => {
  const { origin, pathname } = new URL(resource);

  return Response.json(
    {
      jsonrpc: "2.0",
      error: {
        code: -32_000,
        message: "This connection to Graffiti has ended. Connect again to go on.",
      },
      id: null,
    },
    {
      status: 401,
      headers: {
        "WWW-Authenticate": `Bearer error="invalid_token", resource_metadata="${origin}/.well-known/oauth-protected-resource${pathname}"`,
      },
    },
  );
};

const askToSlowDown = (seconds: number) =>
  Response.json(
    {
      jsonrpc: "2.0",
      error: {
        code: -32_000,
        message: `Too many requests to Graffiti. Try again in ${seconds} seconds.`,
      },
      id: null,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(seconds),
      },
    },
  );
