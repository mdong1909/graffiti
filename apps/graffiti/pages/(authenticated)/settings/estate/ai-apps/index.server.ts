import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";
import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { aiReadsRequest } from "../../../../../src/client/ai-access/views";
import { loadFatePage } from "../../../../../src/server/fate/page-reads";
import { requirePermission } from "../../../../../src/server/require-permission";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "What AI apps opened" }));

export const loader = defineHandler(async (c) => {
  const { team } = await requirePermission(c, "estate.manage");

  const { page, perPage } = ZUrlSearchParamsSchema.parse(
    Object.fromEntries(new URL(c.req.url).searchParams),
  );

  return {
    ...(await loadFatePage(c, (fate) => fate.request(aiReadsRequest({ page, perPage })))),
    estateId: team.id,
  };
});
