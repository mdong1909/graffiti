import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { HTTPException } from "hono/http-exception";
import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { toHref } from "../../../../src/client/url/href";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requirePermission } from "../../../../src/server/require-permission";
import { findLastContract } from "../../../../src/tools/esignature/documents/find-team-contract.server";
import { editorEnvelopeRequest } from "../../../../src/tools/esignature/editor/views";
import { formatFilePath } from "../../../../src/tools/files/paths";

export type Props = InferProps<typeof loader>;

export const ssr = false;

export const head = defineHead(() => ({ title: "Edit document" }));

export const loader = defineHandler(async (c) => {
  const { team } = await requirePermission(c, "esignature.view");

  const contract = await findLastContract(team.id, c.req.param("id") ?? "");

  if (!contract) {
    return c.notFound();
  }

  const { envelopeId, fileId } = contract;

  if (!hasPermission(team.currentTeamRole, "esignature.send")) {
    throw new HTTPException(302, {
      res: c.redirect(toHref(formatFilePath(fileId))),
    });
  }

  const page = await loadFatePage(c, (fate) => fate.request(editorEnvelopeRequest(envelopeId)));

  return {
    ...page,
    envelopeId,
    fileId,
  };
});
