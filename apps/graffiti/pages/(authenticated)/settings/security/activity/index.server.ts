import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";
import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { securityAuditLogsRequest } from "../../../../../src/client/account/views";
import { loadFatePage } from "../../../../../src/server/fate/page-reads";
import { requireSession } from "../../../../../src/server/require-session";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Security activity" }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);

  const { page, perPage } = ZUrlSearchParamsSchema.parse(
    Object.fromEntries(new URL(c.req.url).searchParams),
  );

  const fatePage = await loadFatePage(c, (fate) =>
    fate.request(
      securityAuditLogsRequest({
        page,
        perPage,
      }),
    ),
  );

  return {
    ...fatePage,
    userId: user.id,
  };
});
