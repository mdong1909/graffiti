import { defineHandler } from "void";

import { handleTokenEnvelopeItemFile } from "~/tools/esignature/files/envelope-file-handlers.server";

export const GET = defineHandler(async (c) => {
  return await handleTokenEnvelopeItemFile(c, {
    token: c.req.param("token") ?? "",
    envelopeItemId: c.req.param("envelopeItemId") ?? "",
    version: c.req.param("version"),
    isDownload: true,
  });
});
