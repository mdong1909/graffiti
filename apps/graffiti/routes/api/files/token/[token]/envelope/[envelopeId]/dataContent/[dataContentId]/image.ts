import { defineHandler } from "void";

import { handleTokenDataContentImage } from "~/tools/esignature/files/envelope-file-handlers.server";

export const GET = defineHandler(async (c) => {
  return await handleTokenDataContentImage(c, {
    token: c.req.param("token") ?? "",
    envelopeId: c.req.param("envelopeId") ?? "",
    dataContentId: c.req.param("dataContentId") ?? "",
  });
});
