import { Hono } from "hono";
import { defineMiddleware } from "void";
import type { defineHandler } from "void";
import { getSession } from "void/auth";

import sameSite from "../../middleware/01.same-site";
import { runSignedInAs } from "./fate/call-fate-as";
import { setRequestInfo } from "./request-state";

type Route = ReturnType<typeof defineHandler>;

type RouteCall = RequestInit & {
  /** Its own for each call unless given, so tests don't share a rate limit. */
  ipAddress?: string;
};

/**
 * Sends one request to a handler from `routes/`, behind the same-site check and signed in as `userId` (`null` for
 * signed out). For tests, with `createTestDb()`. `pattern` is the route's path, such as `/api/bid/:token`.
 */
export const callRouteAs = async (
  userId: number | null,
  { pattern, route }: { pattern: string; route: Route },
  path: string,
  { ipAddress = crypto.randomUUID(), ...init }: RouteCall = {},
) =>
  await runSignedInAs(userId, async () => {
    setRequestInfo({ requestId: "test", requestMetadata: { ipAddress } });

    const app = new Hono().use(sameSite).all(
      pattern,
      defineMiddleware(async (c) => {
        c.set("user", getSession()?.user ?? null);

        const answer = await route(c);

        if (!(answer instanceof Response)) {
          throw new TypeError(`${pattern} didn't answer with a Response.`);
        }

        return answer;
      }),
    );

    return await app.request(path, init);
  });
