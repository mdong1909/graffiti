import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { getOptionalSessionState } from "../../../src/server/require-session";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Verify Email" }));

type VerifyEmailState = "verified" | "expired" | "failed" | "missing-token";

// Better Auth verifies the token at `/api/auth/verify-email`, then redirects here: with no query
// after it signed the person in, with `?error=` when the token is bad or expired.
export const loader = defineHandler((c) => {
  const error = c.req.query("error");

  if (error) {
    const state: VerifyEmailState = error === "token_expired" ? "expired" : "failed";

    return { state };
  }

  const state: VerifyEmailState = getOptionalSessionState()?.user.emailVerified
    ? "verified"
    : "missing-token";

  return { state };
});
