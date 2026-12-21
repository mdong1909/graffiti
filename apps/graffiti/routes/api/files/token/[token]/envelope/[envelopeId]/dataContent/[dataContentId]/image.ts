import { defineHandler } from 'void';

import { handleTokenDataContentImage } from '~/server/files/envelope-file-handlers';

export const GET = defineHandler(async (c) => {
  return await handleTokenDataContentImage(c, {
    token: c.req.param('token') ?? '',
    envelopeId: c.req.param('envelopeId') ?? '',
    dataContentId: c.req.param('dataContentId') ?? '',
  });
});
