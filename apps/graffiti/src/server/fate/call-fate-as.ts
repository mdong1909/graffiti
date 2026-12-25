import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { createFateFetchHandler } from "@nkzw/fate/server";
import { eq } from "drizzle-orm";
import { withRuntimeRequest } from "void/_env";
import { getSession } from "void/auth";
import type { AuthState } from "void/auth";
import { z } from "zod";

import { db } from "../../../db/client";
import { users } from "../../../db/schema/index";
import { assertFound } from "../../../db/seed/utils";
import { setRequestInfo } from "../request-state";
import { fateServer } from "./server";

const handleFate = createFateFetchHandler(fateServer);

const ZFateResult = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    data: z.unknown(),
  }),
  z.object({
    ok: z.literal(false),
    error: z.object({
      code: z.string(),
      message: z.string(),
      // The `AppError` of a refusal, or what zod found wrong with invalid input.
      issues: z
        .union([
          z.array(
            z.object({
              message: z.string(),
            }),
          ),
          z.object({
            appError: z.unknown(),
          }),
        ])
        .optional(),
    }),
  }),
]);

const ZFateResponse = z.object({
  results: z.array(ZFateResult),
});

export type FateResult = z.infer<typeof ZFateResult>;

type FateOperation =
  | {
      kind: "query";
      name: string;
      args?: unknown;
      select: Array<string>;
      /** The arguments of the fields selected, by their path: a list's page. */
      selectionArgs?: Record<string, { first?: number; after?: string }>;
    }
  | {
      kind: "mutation";
      name: string;
      input: unknown;
      select: Array<string>;
    }
  | {
      kind: "byId";
      type: string;
      ids: Array<string>;
      select: Array<string>;
    };

/**
 * Sends one operation to the app's fate server in this process, signed in as `userId` (`null` for signed out), and
 * returns its result. For tests, with `createTestDb()`. The route's middleware doesn't run: cookies, the same-site
 * check and rate limits are covered by `packages/testing/e2e`.
 */
export const callFateAs = async (userId: number | null, operation: FateOperation) => {
  const [result] = await callFateBatchAs(userId, [operation]);

  return result;
};

/** The same for several operations sent as one request, as the browser batches them. */
export const callFateBatchAs = async (userId: number | null, operations: Array<FateOperation>) =>
  await runSignedInAs(userId, async () => {
    const response = await handleFate(
      new Request("http://localhost/fate", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          version: 4,
          operations: operations.map((operation, index) => ({
            id: String(index),
            ...operation,
          })),
        }),
      }),
    );

    return ZFateResponse.parse(await response.json()).results;
  });

/** Runs `run` as part of a request from `userId` (`null` for signed out). For tests of handlers that read the session. */
export const runSignedInAs = async <T>(
  userId: number | null,
  run: () => Promise<T>,
): Promise<T> => {
  const session = userId === null ? null : await sessionOf(userId);

  return await withRuntimeRequest({}, async () => {
    signIn(session);
    setRequestInfo({
      requestId: "test",
      requestMetadata: {
        ipAddress: "203.0.113.7",
        userAgent: "test-agent",
      },
    });

    return await run();
  });
};

/** The `AppError` code of a refusal, or fate's own code when it carries none. `null` for an answer. */
export const refusalCodeOf = (result: FateResult) => {
  if (result.ok) {
    return null;
  }

  const { code, issues } = result.error;
  const appError = issues && "appError" in issues ? issues.appError : undefined;

  return AppError.parseFromJSON(appError)?.code ?? code;
};

/** The session Better Auth would load for the user, from their row, so a role or a ban in the database counts. */
const sessionOf = async (userId: number): Promise<AuthState> => {
  const user = assertFound(
    await db.query.users.findFirst({
      where: eq(users.id, userId),
    }),
    "user",
  );
  const now = new Date();

  return {
    session: {
      id: "1",
      userId: String(user.id),
      token: "test-session",
      expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
      createdAt: now,
      updatedAt: now,
    },
    user: {
      ...user,
      id: String(user.id),
      name: user.name ?? "",
    },
  };
};

// VOID-WORKAROUND(test-sign-in): `void/testing` can sign a run in, but starts a Worker process for the app's KV and R2
// first. This fills the request local Void's auth middleware fills, as gravity's test env does. Use Void's own once it
// can sign in without a Worker.
const AUTH_STATE = Symbol.for("void.authState.v1");

type VoidAuthState = {
  set: (value: { user: AuthState["user"] | null; state: AuthState | null }) => void;
};

const isVoidAuthState = (value: unknown): value is VoidAuthState =>
  typeof value === "object" && value !== null && "set" in value && typeof value.set === "function";

const signIn = (session: AuthState | null) => {
  const authState: unknown = Object.getOwnPropertyDescriptor(globalThis, AUTH_STATE)?.value;

  if (isVoidAuthState(authState)) {
    authState.set({
      user: session?.user ?? null,
      state: session,
    });
  }

  if (getSession()?.user.id !== session?.user.id) {
    throw new Error("Void no longer keeps the session under void.authState.v1. Update signIn().");
  }
};
