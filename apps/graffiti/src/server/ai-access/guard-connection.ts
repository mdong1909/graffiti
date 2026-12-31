import type { AuthContext, MiddlewareContext, MiddlewareOptions } from "better-auth";
import { APIError, getSessionFromCtx } from "better-auth/api";

import { findLiveConnection, getAiMembership } from "./connections";

type AuthMiddlewareContext = MiddlewareContext<MiddlewareOptions, AuthContext>;

/**
 * Before a person allows an AI app: refuses whoever can't connect one. Before an app they allowed earlier is let
 * through without asking: ends a connection past its time, so they are asked again.
 */
export const guardAiConnection = async (ctx: AuthMiddlewareContext) => {
  if (ctx.path !== "/oauth2/consent" && ctx.path !== "/oauth2/authorize") {
    return;
  }

  const session = await getSessionFromCtx(ctx);

  if (!session) {
    return;
  }

  const userId = Number(session.user.id);

  if (ctx.path === "/oauth2/authorize") {
    const clientId: unknown = ctx.query?.client_id;

    if (typeof clientId === "string") {
      await findLiveConnection({ userId, clientId }, new Date());
    }

    return;
  }

  // Saying no is always open to them, so the app hears about it.
  const body: unknown = ctx.body;

  if (isAccepted(body) && !(await getAiMembership(userId))) {
    throw new APIError("FORBIDDEN", {
      code: "AI_ACCESS_OFF",
      message: "You can't connect an AI app to this estate",
    });
  }
};

const isAccepted = (body: unknown) =>
  typeof body === "object" && body !== null && "accept" in body && body.accept === true;
