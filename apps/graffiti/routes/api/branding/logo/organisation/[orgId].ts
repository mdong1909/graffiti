import { db } from '@graffiti/db';
import { organisations } from '@graffiti/db/schema';
import {
  BRANDING_LOGO_ALLOWED_TYPES,
  BRANDING_LOGO_MAX_SIZE_BYTES,
  BRANDING_LOGO_MAX_SIZE_MB,
} from '@graffiti/lib/constants/branding';
import { updateOrganisationBrandingLogo } from '@graffiti/lib/server-only/organisation/update-organisation-branding-logo';
import { brandingLogoUploadRateLimit } from '@graffiti/lib/server-only/rate-limit/rate-limits';
import { eq } from 'drizzle-orm';
import { defineHandler } from 'void';

import { appErrorResponse } from '../../../../../src/server/app-error-response';
import { brandingLogoResponse } from '../../../../../src/server/branding-logo-response';
import { rateLimitMiddleware } from '../../../../../src/server/rate-limit';
import { requireApiUser } from '../../../../../src/server/require-api-user';

export const GET = defineHandler(async (c) => {
  const organisation = await db.query.organisations.findFirst({
    where: eq(organisations.id, c.req.param('orgId') ?? ''),
    with: {
      organisationGlobalSettings: true,
    },
  });

  return await brandingLogoResponse(c.req.raw, organisation?.organisationGlobalSettings);
});

/**
 * Stores the organisation's logo from a multipart `brandingLogo` file, or clears it when the field is left out.
 */
export const POST = defineHandler(rateLimitMiddleware(brandingLogoUploadRateLimit), async (c) => {
  try {
    const user = requireApiUser(c);

    const body = await c.req.parseBody().catch(() => null);

    if (!body) {
      return c.json({ error: 'Expected a multipart body' }, 400);
    }

    const { brandingLogo } = body;

    if (brandingLogo !== undefined && !(brandingLogo instanceof File)) {
      return c.json({ error: 'Expected "brandingLogo" to be a file' }, 400);
    }

    if (brandingLogo && brandingLogo.size > BRANDING_LOGO_MAX_SIZE_BYTES) {
      return c.json({ error: `File cannot be larger than ${BRANDING_LOGO_MAX_SIZE_MB}MB` }, 400);
    }

    // The declared type is the client's to choose, so this is only an early refusal; the bytes are checked when
    // the image is re-encoded.
    if (brandingLogo && !BRANDING_LOGO_ALLOWED_TYPES.includes(brandingLogo.type)) {
      return c.json({ error: 'File must be a JPG, PNG, or WebP image' }, 400);
    }

    await updateOrganisationBrandingLogo({
      userId: user.id,
      organisationId: c.req.param('orgId') ?? '',
      brandingLogo,
    });

    return c.json({
      ok: true,
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }
});
