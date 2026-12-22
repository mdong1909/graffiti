import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../../../../src/server/fate/page-reads";
import { requireSession } from "../../../../../../src/server/require-session";
import { editorEnvelopeRequest } from "../../../../../../src/tools/esignature/editor/views";

export type Props = InferProps<typeof loader>;

export const ssr = false;

export const head = defineHead(() => ({ title: "Edit document" }));

export const loader = defineHandler(async (c) => {
  requireSession(c);

  const teamUrl = c.req.param("teamUrl") ?? "";
  const envelopeId = c.req.param("id") ?? "";

  const page = await loadFatePage(c, (fate) =>
    fate.request(editorEnvelopeRequest(teamUrl, envelopeId)),
  );

  return {
    ...page,
    teamUrl,
    envelopeId,
  };
});
