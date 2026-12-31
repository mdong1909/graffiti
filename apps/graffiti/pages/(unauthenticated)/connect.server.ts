import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import { getAuth } from "void/auth";

import { readConnectRequest } from "../../src/server/ai-access/read-connect-request";
import { requireSession } from "../../src/server/require-session";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Connect an AI app" }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);
  const query = new URL(c.req.url).search.slice(1);
  const { secret } = await getAuth(c).$context;

  return {
    query,
    person: user.name || user.email,
    request: await readConnectRequest({ userId: user.id, query, secret }),
  };
});
