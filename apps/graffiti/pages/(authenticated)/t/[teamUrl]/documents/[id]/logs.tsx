import type { Recipient } from '@graffiti/db/types';
import { Card } from '@graffiti/ui/primitives/card';
import { Link } from '@void/react';
import { ChevronLeft } from 'lucide-react';
import { DateTime } from 'luxon';
import { toHref } from '~/client/href';

import { DocumentAuditLogDownloadButton } from '../../../../../../src/components/general/document/document-audit-log-download-button';
import { DocumentCertificateDownloadButton } from '../../../../../../src/components/general/document/document-certificate-download-button';
import {
  DocumentStatus as DocumentStatusComponent,
  FRIENDLY_STATUS_MAP,
} from '../../../../../../src/components/general/document/document-status';
import { DocumentLogsTable } from '../../../../../../src/components/tables/document-logs-table';

import type { Props } from './logs.server';

const formatRecipientText = (recipient: Pick<Recipient, 'email' | 'name' | 'role'>) => {
  let text = recipient.email;

  if (recipient.name) {
    text = `${recipient.name} (${recipient.email})`;
  }

  return `[${recipient.role}] ${text}`;
};

export default function DocumentsLogsPage({ document, recipients, documentRootPath, userId }: Props) {
  const documentInformation: Array<{ description: string; value: string }> = [
    {
      description: 'Document title',
      value: document.title,
    },
    {
      description: 'Document ID',
      value: document.envelopeId,
    },
    {
      description: 'Document status',
      value: FRIENDLY_STATUS_MAP[document.status].label,
    },
    {
      description: 'Created by',
      value: document.user.name ? `${document.user.name} (${document.user.email})` : document.user.email,
    },
    {
      description: 'Date created',
      value: DateTime.fromJSDate(document.createdAt)
        .setLocale('en-US')
        .toLocaleString(DateTime.DATETIME_MED_WITH_SECONDS),
    },
    {
      description: 'Last updated',
      value: DateTime.fromJSDate(document.updatedAt)
        .setLocale('en-US')
        .toLocaleString(DateTime.DATETIME_MED_WITH_SECONDS),
    },
    {
      description: 'Time zone',
      value: document.documentMeta?.timezone ?? 'N/A',
    },
  ];

  return (
    <div className="mx-auto -mt-4 w-full max-w-screen-xl px-4 md:px-8">
      <Link
        href={toHref(`${documentRootPath}/${document.envelopeId}`)}
        className="flex items-center text-documenso-700 hover:opacity-80"
      >
        <ChevronLeft className="mr-2 inline-block h-5 w-5" />
        Document
      </Link>

      <div className="flex flex-col">
        <div>
          <h1
            className="mt-4 block max-w-[20rem] truncate font-semibold text-2xl md:max-w-[30rem] md:text-3xl"
            title={document.title}
          >
            {document.title}
          </h1>
        </div>
        <div className="mt-1 flex flex-col justify-between sm:flex-row">
          <div className="mt-2.5 flex items-center gap-x-6">
            <DocumentStatusComponent inheritColor status={document.status} className="text-muted-foreground" />
          </div>
          <div className="mt-4 flex w-full flex-row sm:mt-0 sm:w-auto sm:self-end">
            <DocumentCertificateDownloadButton
              className="mr-2"
              envelopeId={document.envelopeId}
              documentStatus={document.status}
            />

            <DocumentAuditLogDownloadButton envelopeId={document.envelopeId} />
          </div>
        </div>
      </div>

      <section className="mt-6">
        <Card className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2" degrees={45} gradient>
          {documentInformation.map((info, i) => (
            <div className="text-foreground text-sm" key={i}>
              <h3 className="font-semibold">{info.description}</h3>
              <p className="truncate text-muted-foreground">{info.value}</p>
            </div>
          ))}

          <div className="text-foreground text-sm">
            <h3 className="font-semibold">Recipients</h3>
            <ul className="list-inside list-disc text-muted-foreground">
              {recipients.map((recipient) => (
                <li key={`recipient-${recipient.id}`}>
                  <span>{formatRecipientText(recipient)}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </section>

      <section className="mt-6">
        <DocumentLogsTable envelopeId={document.envelopeId} userId={userId} />
      </section>
    </div>
  );
}
