import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { filesPageRequests } from "../../../src/tools/files/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Files" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "files.view");

  return await loadFatePage(c, (fate) => filesPageRequests.load(fate));
});
