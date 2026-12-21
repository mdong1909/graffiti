import { defineHandler } from 'void';

import { handleSessionDataContentImage } from '~/server/files/envelope-file-handlers';

export const GET = defineHandler(async (c) => {
  return await handleSessionDataContentImage(c, {
    envelopeId: c.req.param('envelopeId') ?? '',
    dataContentId: c.req.param('dataContentId') ?? '',
  });
});
