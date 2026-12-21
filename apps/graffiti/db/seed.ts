import { seedDatabase as seedInitialData } from '@graffiti/db/seed/initial-seed';
import { seedDatabase as seedMediumAccount } from '@graffiti/db/seed/medium-account-seed';
import { seedReferenceData } from '@graffiti/db/seed/reference-data';
import { defineSeed } from 'void/seed';

import { seedDeletedServiceAccount } from './service-accounts-seed';

// The seeds write through `@graffiti/db/node`, the same client the E2E helpers use, which reads
// `DATABASE_URL` from the `.env` `void db seed` loads.
export default defineSeed(async () => {
  await seedReferenceData();
  await seedInitialData();
  await seedMediumAccount();
  await seedDeletedServiceAccount();
});
