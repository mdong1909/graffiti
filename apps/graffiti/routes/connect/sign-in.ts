import { defineHandler } from "void";

import { toHref } from "../../src/client/url/href";
import { getConnectStep } from "../../src/server/ai-access/sign-in-request";
import { getOptionalSessionState } from "../../src/server/require-session";

// Where Better Auth sends someone who must sign in before they can allow an AI app.
export const GET = defineHandler((c) =>
  c.redirect(toHref(getConnectStep(new URL(c.req.url), getOptionalSessionState() !== null))),
);
