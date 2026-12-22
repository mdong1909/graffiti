import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { formatDocumentsPath } from "@graffiti/shared/utils/teams.ts";
import { HTTPException } from "hono/http-exception";
import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { toHref } from "../../../../../../src/client/url/href";
import { loadFatePage } from "../../../../../../src/server/fate/page-reads";
import { requireSession } from "../../../../../../src/server/require-session";
import { getTeamByUrl } from "../../../../../../src/server/team/get-team";
import { editorEnvelopeRequest } from "../../../../../../src/tools/esignature/editor/views";

export type Props = InferProps<typeof loader>;

export const ssr = false;

export const head = defineHead(() => ({ title: "Edit document" }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);

  const teamUrl = c.req.param("teamUrl") ?? "";
  const envelopeId = c.req.param("id") ?? "";

  const team = await getTeamByUrl({
    userId: user.id,
    teamUrl,
  }).catch(() => null);

  if (team && !hasPermission(team.currentTeamRole, "esignature.send")) {
    throw new HTTPException(302, {
      res: c.redirect(toHref(`${formatDocumentsPath(team.url)}/${encodeURIComponent(envelopeId)}`)),
    });
  }

  const page = await loadFatePage(c, (fate) =>
    fate.request(editorEnvelopeRequest(teamUrl, envelopeId)),
  );

  return {
    ...page,
    teamUrl,
    envelopeId,
  };
});
