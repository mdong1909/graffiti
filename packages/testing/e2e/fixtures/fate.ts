import type { APIRequestContext, Page } from "@playwright/test";

import { getAppUrl } from "./app-url";
import { WEBAPP_ORIGIN_HEADERS } from "./authentication";
import { readJson } from "./json";

/**
 * What `/fate` answers for one operation, as fate's native protocol (version 4) sends it.
 */
export type FateResult =
  | {
      ok: true;
      data: unknown;
    }
  | {
      ok: false;
      error: {
        code: string;
        message: string;
        issues?: {
          appError?: unknown;
        };
      };
    };

type FateOperation =
  | {
      kind: "query";
      /** A root, such as `team` or `webhook`. */
      name: string;
      args?: Record<string, unknown>;
      /** Dotted field paths, such as `webhooks.webhookUrl` (a list's `items.node` is left out of the path). */
      select: Array<string>;
    }
  | {
      kind: "mutation";
      /** A mutation, such as `webhook.create`. */
      name: string;
      input: unknown;
      select: Array<string>;
    };

/**
 * Sends one operation to `/fate` with the context's cookies, the way the app's own client does, and returns its
 * result. A refusal at the HTTP level (the same-site check, a missing session cookie on a guarded route, the
 * rate limit) comes back as `{ ok: false }` with the status as its code.
 */
export const callFate = async (
  api: APIRequestContext | Page,
  operation: FateOperation,
): Promise<FateResult> => {
  const request = "context" in api ? api.context().request : api;

  const response = await request.post(`${getAppUrl()}/fate`, {
    headers: {
      ...WEBAPP_ORIGIN_HEADERS,
      "content-type": "application/json",
    },
    data: JSON.stringify({
      version: 4,
      operations: [
        {
          id: "1",
          ...operation,
        },
      ],
    }),
  });

  if (!response.ok()) {
    return {
      ok: false,
      error: {
        code: String(response.status()),
        message: await response.text(),
      },
    };
  }

  const { results } = await readJson<{ results: Array<FateResult & { id: string }> }>(response);
  const [result] = results;

  if (!result) {
    throw new Error("fate answered without a result.");
  }

  return result;
};
