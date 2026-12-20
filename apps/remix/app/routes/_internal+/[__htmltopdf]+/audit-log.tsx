import { DOCUMENT_STATUS } from '@documenso/lib/constants/document';
import { RECIPIENT_ROLES_DESCRIPTION } from '@documenso/lib/constants/recipient-roles';
import { unsafeGetEntireEnvelope } from '@documenso/lib/server-only/admin/get-entire-document';
import { decryptSecondaryData } from '@documenso/lib/server-only/crypto/decrypt';
import { findDocumentAuditLogs } from '@documenso/lib/server-only/document/find-document-audit-logs';
import { getOrganisationClaimByTeamId } from '@documenso/lib/server-only/organisation/get-organisation-claims';
import { mapSecondaryIdToDocumentId } from '@documenso/lib/utils/envelope';
import { Card, CardContent } from '@documenso/ui/primitives/card';
import { EnvelopeType } from '@prisma/client';
import { DateTime } from 'luxon';
import { redirect } from 'react-router';

import { BrandingLogo } from '~/components/general/branding-logo';
import { InternalAuditLogTable } from '~/components/tables/internal-audit-log-table';
import appStylesheet from '~/app.css?url';

import type { Route } from './+types/audit-log';
import auditLogStylesheet from './audit-log.print.css?url';

export const links: Route.LinksFunction = () => [
  { rel: 'stylesheet', href: appStylesheet },
  { rel: 'stylesheet', href: auditLogStylesheet },
];

export async function loader({ request }: Route.LoaderArgs) {
  const d = new URL(request.url).searchParams.get('d');

  if (typeof d !== 'string' || !d) {
    throw redirect('/');
  }

  const rawDocumentId = decryptSecondaryData(d);

  if (!rawDocumentId || Number.isNaN(Number(rawDocumentId))) {
    throw redirect('/');
  }

  const documentId = Number(rawDocumentId);

  const envelope = await unsafeGetEntireEnvelope({
    id: {
      type: 'documentId',
      id: documentId,
    },
    type: EnvelopeType.DOCUMENT,
  }).catch(() => null);

  if (!envelope) {
    throw redirect('/');
  }

  const organisationClaim = await getOrganisationClaimByTeamId({ teamId: envelope.teamId });

  const { data: auditLogs } = await findDocumentAuditLogs({
    documentId,
    userId: envelope.userId,
    teamId: envelope.teamId,
    perPage: 100_000,
  });

  return {
    auditLogs,
    document: {
      id: mapSecondaryIdToDocumentId(envelope.secondaryId),
      title: envelope.title,
      status: envelope.status,
      envelopeId: envelope.id,
      user: {
        name: envelope.user.name,
        email: envelope.user.email,
      },
      recipients: envelope.recipients,
      createdAt: envelope.createdAt,
      updatedAt: envelope.updatedAt,
      deletedAt: envelope.deletedAt,
      documentMeta: envelope.documentMeta,
    },
    hidePoweredBy: organisationClaim.flags.hidePoweredBy,
  };
}

export default function AuditLog({ loaderData }: Route.ComponentProps) {
  const { auditLogs, document, hidePoweredBy } = loaderData;

  return (
    <div className="print-provider pointer-events-none mx-auto max-w-screen-md">
      <div className="mb-6 border-b pb-4">
        <h1 className="font-semibold text-xl">Audit Log</h1>
      </div>

      <Card>
        <CardContent className="grid grid-cols-2 gap-4 p-6 text-sm print:text-xs">
          <p>
            <span className="font-medium">Envelope ID</span>

            <span className="mt-1 block break-words">{document.envelopeId}</span>
          </p>

          <p>
            <span className="font-medium">Enclosed Document</span>

            <span className="mt-1 block break-words">{document.title}</span>
          </p>

          <p>
            <span className="font-medium">Status</span>

            <span className="mt-1 block">
              {document.deletedAt ? 'Deleted' : DOCUMENT_STATUS[document.status].description.toUpperCase()}
            </span>
          </p>

          <p>
            <span className="font-medium">Owner</span>

            <span className="mt-1 block break-words">
              {document.user.name} ({document.user.email})
            </span>
          </p>

          <p>
            <span className="font-medium">Created At</span>

            <span className="mt-1 block">
              {DateTime.fromJSDate(document.createdAt).setLocale('en-US').toFormat('yyyy-MM-dd hh:mm:ss a (ZZZZ)')}
            </span>
          </p>

          <p>
            <span className="font-medium">Last Updated</span>

            <span className="mt-1 block">
              {DateTime.fromJSDate(document.updatedAt).setLocale('en-US').toFormat('yyyy-MM-dd hh:mm:ss a (ZZZZ)')}
            </span>
          </p>

          <p>
            <span className="font-medium">Time Zone</span>

            <span className="mt-1 block break-words">{document.documentMeta?.timezone ?? 'N/A'}</span>
          </p>

          <div>
            <p className="font-medium">Recipients</p>

            <ul className="mt-1 list-inside list-disc">
              {document.recipients.map((recipient) => (
                <li key={recipient.id}>
                  <span className="text-muted-foreground">
                    [{RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName}]
                  </span>{' '}
                  {recipient.name} ({recipient.email})
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      <div className="mt-8">
        <InternalAuditLogTable logs={auditLogs} />
      </div>

      {!hidePoweredBy && (
        <div className="my-8 flex-row-reverse">
          <div className="flex items-end justify-end gap-x-4">
            <BrandingLogo className="max-h-6 print:max-h-4" />
          </div>
        </div>
      )}
    </div>
  );
}
