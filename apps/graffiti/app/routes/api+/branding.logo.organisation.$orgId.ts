import { db } from '@graffiti/db';
import { organisations } from '@graffiti/db/schema';
import { sha256 } from '@graffiti/lib/universal/crypto';
import { getFileServerSide, ZGetFileOptionsSchema } from '@graffiti/lib/universal/upload/get-file.server';
import { loadLogo } from '@graffiti/lib/utils/images/logo';

import { logger } from '@graffiti/lib/utils/logger';
import { eq } from 'drizzle-orm';
import type { Route } from './+types/branding.logo.organisation.$orgId';

const CACHE_CONTROL = 'public, max-age=0, stale-while-revalidate=86400';

export async function loader({ params, request }: Route.LoaderArgs) {
  const organisationId = params.orgId;

  if (!organisationId) {
    return Response.json(
      {
        status: 'error',
        message: 'Invalid organisation ID',
      },
      { status: 400 },
    );
  }

  const organisation = await db.query.organisations.findFirst({
    where: eq(organisations.id, organisationId),
    with: {
      organisationGlobalSettings: true,
    },
  });

  const settings = organisation?.organisationGlobalSettings;

  if (!settings || !settings.brandingLogo) {
    return Response.json(
      {
        status: 'error',
        message: 'Logo not found',
      },
      { status: 404 },
    );
  }

  if (!settings.brandingEnabled) {
    return Response.json(
      {
        status: 'error',
        message: 'Branding is not enabled',
      },
      { status: 400 },
    );
  }

  const etag = `"${Buffer.from(sha256(settings.brandingLogo)).toString('hex')}"`;

  if (request.headers.get('If-None-Match') === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: etag,
        'Cache-Control': CACHE_CONTROL,
      },
    });
  }

  const file = await getFileServerSide(ZGetFileOptionsSchema.parse(JSON.parse(settings.brandingLogo))).catch(
    (error: unknown) => {
      logger.error(error);
    },
  );

  if (!file) {
    return Response.json(
      {
        status: 'error',
        message: 'Not found',
      },
      { status: 404 },
    );
  }

  const { content, contentType } = await loadLogo(file);

  return new Response(content, {
    headers: {
      'Content-Type': contentType,
      'Content-Length': content.length.toString(),
      'Cache-Control': CACHE_CONTROL,
      ETag: etag,
    },
  });
}
