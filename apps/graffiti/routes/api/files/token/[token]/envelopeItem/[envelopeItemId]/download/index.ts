import { defineHandler } from 'void';

import { handleTokenEnvelopeItemFile } from '~/server/files/envelope-file-handlers';

export const GET = defineHandler(async (c) => {
  return await handleTokenEnvelopeItemFile(c, {
    token: c.req.param('token') ?? '',
    envelopeItemId: c.req.param('envelopeItemId') ?? '',
    version: c.req.param('version'),
    isDownload: true,
  });
});
