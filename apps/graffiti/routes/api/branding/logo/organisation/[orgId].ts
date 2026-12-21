import { db } from '@graffiti/db';
import { organisations } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';
import { defineHandler } from 'void';

import { brandingLogoResponse } from '../../../../../src/server/branding-logo-response';

export const GET = defineHandler(async (c) => {
  const organisation = await db.query.organisations.findFirst({
    where: eq(organisations.id, c.req.param('orgId') ?? ''),
    with: {
      organisationGlobalSettings: true,
    },
  });

  return await brandingLogoResponse(c.req.raw, organisation?.organisationGlobalSettings);
});
