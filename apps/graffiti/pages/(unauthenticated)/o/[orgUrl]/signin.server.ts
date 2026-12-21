import { db } from '@graffiti/db';
import { organisations } from '@graffiti/db/schema';
import { eq, sql } from 'drizzle-orm';
import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import { getOptionalSessionState } from '../../../../src/server/require-session';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Sign In' }));

export const loader = defineHandler(async (c) => {
  const orgUrl = c.req.param('orgUrl');

  if (!orgUrl) {
    return c.notFound();
  }

  const organisation = await db.query.organisations.findFirst({
    where: eq(organisations.url, orgUrl),
    columns: {
      id: true,
      name: true,
    },
    with: {
      organisationClaim: true,
      organisationAuthenticationPortal: {
        columns: {
          enabled: true,
        },
      },
      members: {
        columns: {
          userId: true,
        },
      },
    },
  });

  if (
    !organisation ||
    !organisation.organisationAuthenticationPortal.enabled ||
    !organisation.organisationClaim.flags.authenticationPortal
  ) {
    return c.notFound();
  }

  const sessionState = getOptionalSessionState();

  if (sessionState && organisation.members.some((member) => member.userId === sessionState.user.id)) {
    return c.redirect(`/o/${orgUrl}`);
  }

  const { rows: providers } = await db.execute<{ providerId: string }>(
    sql`SELECT "providerId" FROM "ssoProvider" WHERE "organizationId" = ${organisation.id} LIMIT 1`,
  );

  return {
    organisationName: organisation.name,
    orgUrl,
    providerId: providers[0]?.providerId ?? null,
    isVerificationRequired: c.req.query('action') === 'verification-required',
  };
});
