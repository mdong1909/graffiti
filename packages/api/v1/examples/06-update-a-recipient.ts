import { initClient } from '@ts-rest/core';

import { logger } from '@documenso/lib/utils/logger';
import { ApiContractV1 } from '../contract';

const main = async () => {
  const client = initClient(ApiContractV1, {
    baseUrl: 'http://localhost:3000/api/v1',
    baseHeaders: {
      authorization: 'Bearer <my-token>',
    },
  });

  const documentId = '1';
  const recipientId = '1';

  const { status } = await client.updateRecipient({
    params: {
      id: documentId,
      recipientId,
    },
    body: {
      name: 'Johnathon Doe',
    },
  });

  if (status !== 200) {
    throw new Error('Failed to update recipient');
  }
};

main().catch((error: unknown) => {
  logger.error(error);
  process.exit(1);
});
