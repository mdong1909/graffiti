import { defineHandler } from "void";

import { handleSessionDataContentImage } from "~/tools/esignature/files/envelope-file-handlers.server";

export const GET = defineHandler(async (c) => {
  return await handleSessionDataContentImage(c, {
    envelopeId: c.req.param("envelopeId") ?? "",
    dataContentId: c.req.param("dataContentId") ?? "",
  });
});
