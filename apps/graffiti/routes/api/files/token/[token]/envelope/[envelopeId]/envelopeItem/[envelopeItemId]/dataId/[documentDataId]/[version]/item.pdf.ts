import { defineHandler } from "void";

import { handleTokenEnvelopeItemPdf } from "~/tools/esignature/files/envelope-file-handlers.server";

export const GET = defineHandler(async (c) => {
  return await handleTokenEnvelopeItemPdf(c, {
    token: c.req.param("token") ?? "",
    envelopeId: c.req.param("envelopeId") ?? "",
    envelopeItemId: c.req.param("envelopeItemId") ?? "",
    documentDataId: c.req.param("documentDataId") ?? "",
    version: c.req.param("version"),
  });
});
