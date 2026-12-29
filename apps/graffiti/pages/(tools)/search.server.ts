import { SEARCH_RECORDS } from "@graffiti/shared/constants/permissions.ts";
import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { requirePermission } from "../../src/server/require-permission";
import { NAVIGATED_PAGE } from "../../src/shared/fate-page";
export type Props = InferProps<typeof loader>;
export const head = defineHead(() => ({ title: "Search results" }));
export const loader = defineHandler(async (c) => {
  await requirePermission(c, SEARCH_RECORDS);
  return NAVIGATED_PAGE;
});
