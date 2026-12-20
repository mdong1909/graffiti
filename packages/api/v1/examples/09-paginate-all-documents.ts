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

  const page = 1;
  const perPage = 10;

  const { status, body } = await client.getDocuments({
    query: {
      page,
      perPage,
    },
  });

  if (status !== 200) {
    throw new Error('Failed to get documents');
  }

  for (const document of body.documents) {
    logger.info(`Got document with id: ${document.id} and title: ${document.title}`);
  }

  logger.info(`Total documents: ${body.totalPages * perPage}`);
};

main().catch((error: unknown) => {
  logger.error(error);
  process.exit(1);
});
