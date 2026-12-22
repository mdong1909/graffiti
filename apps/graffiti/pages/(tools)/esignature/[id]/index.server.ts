import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requirePermission } from "../../../../src/server/require-permission";
import { envelopeRequest } from "../../../../src/tools/esignature/documents/views";
import { documentRendererRequest } from "../../../../src/tools/esignature/editor/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Document" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "esignature.view");

  const envelopeId = c.req.param("id") ?? "";

  const page = await loadFatePage(c, (fate) =>
    Promise.all([
      fate.request(envelopeRequest(envelopeId)),
      fate.request(documentRendererRequest(envelopeId)),
    ]),
  );

  return {
    ...page,
    envelopeId,
  };
});
