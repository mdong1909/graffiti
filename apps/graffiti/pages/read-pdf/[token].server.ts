import { verifyFileDownloadToken } from "@graffiti/server/storage/file-download-token.ts";
import { defineHandler } from "void";
import type { InferProps } from "void";

export type Props = InferProps<typeof loader>;

/** Opened by the server's own browser, which has no session: the token is for one file and lasts five minutes. */
export const loader = defineHandler((c) => {
  const token = c.req.param("token") ?? "";

  if (!verifyFileDownloadToken({ token })) {
    return c.notFound();
  }

  return {
    fileUrl: `/api/files/${token}`,
  };
});
