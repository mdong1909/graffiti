import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../../../../src/server/fate/page-reads";
import { requireSession } from "../../../../../../src/server/require-session";
import { envelopeRequest } from "../../../../../../src/tools/esignature/documents/views";
import { documentRendererRequest } from "../../../../../../src/tools/esignature/editor/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Document" }));

export const loader = defineHandler(async (c) => {
  requireSession(c);

  const teamUrl = c.req.param("teamUrl") ?? "";
  const envelopeId = c.req.param("id") ?? "";

  const page = await loadFatePage(c, (fate) =>
    Promise.all([
      fate.request(envelopeRequest(teamUrl, envelopeId)),
      fate.request(documentRendererRequest(teamUrl, envelopeId)),
    ]),
  );

  return {
    ...page,
    teamUrl,
    envelopeId,
  };
});
