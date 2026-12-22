import { defineHandler } from "void";

import { handleSessionEnvelopeItemFile } from "~/server/files/envelope-file-handlers";

export const GET = defineHandler(async (c) => {
  return await handleSessionEnvelopeItemFile(c, {
    envelopeId: c.req.param("envelopeId") ?? "",
    envelopeItemId: c.req.param("envelopeItemId") ?? "",
    version: c.req.param("version"),
    isDownload: true,
  });
});
