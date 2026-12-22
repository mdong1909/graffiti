import { defineHandler } from "void";

import { handleSessionEnvelopeItemPdf } from "~/server/files/envelope-file-handlers";

export const GET = defineHandler(async (c) => {
  return await handleSessionEnvelopeItemPdf(c, {
    envelopeId: c.req.param("envelopeId") ?? "",
    envelopeItemId: c.req.param("envelopeItemId") ?? "",
    documentDataId: c.req.param("documentDataId") ?? "",
    version: c.req.param("version"),
  });
});
