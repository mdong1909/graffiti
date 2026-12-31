import { defineHandler } from "void";
import type { InferProps } from "void";
import { z } from "zod";

import { formatFileLinkPath, readFileLink } from "../../src/server/ai-access/file-link";

export type Props = InferProps<typeof loader>;

const ZFromSchema = z.coerce.number().int().min(1).catch(1);

/** Opened by the server's own browser, which has no session: the token is for one version of one file and ends soon. */
export const loader = defineHandler((c) => {
  const token = c.req.param("token") ?? "";

  if (!readFileLink(token)) {
    return c.notFound();
  }

  return {
    fileUrl: formatFileLinkPath(token),
    from: ZFromSchema.parse(new URL(c.req.url).searchParams.get("from")),
  };
});
