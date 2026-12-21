import { RecipientRole, SigningStatus } from '@graffiti/db/enums';
import { downloadFile } from '@graffiti/lib/client-only/download-file';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@graffiti/ui/primitives/accordion';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@graffiti/ui/primitives/tooltip';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Link } from '@void/react';
import { DownloadIcon } from 'lucide-react';
import { DateTime } from 'luxon';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { AdminResultView } from '~/client/admin/documents-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

import { AdminDocumentDeleteDialog } from '~/components/dialogs/admin-document-delete-dialog';
import { DocumentStatus } from '~/components/general/document/document-status';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminDocumentLogsTable } from '~/components/tables/admin-document-logs-table';
import { AdminDocumentRecipientsTable } from '~/components/tables/admin-document-recipients-table';

import { formatDate } from '@graffiti/lib/utils/format-date';
import type { Props } from './[id].server';

export default function AdminDocumentDetailsPage({ envelope }: Props) {
  const { toast } = useToast();
  const fate = useFateClient();

  const [isResealDocumentLoading, setIsResealDocumentLoading] = useState(false);
  const [isDownloadAuditLogsLoading, setIsDownloadAuditLogsLoading] = useState(false);

  const resealDocument = async () => {
    setIsResealDocumentLoading(true);

    try {
      await unwrapMutation(
        fate.mutations.adminDocument.reseal({
          input: {
            id: envelope.id,
          },
          view: AdminResultView,
        }),
      );

      toast({
        title: 'Sealing job started',
        description: 'The document is being sealed in the background',
      });
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to reseal document',
        variant: 'destructive',
      });
    } finally {
      setIsResealDocumentLoading(false);
    }
  };

  const onDownloadAuditLogsClick = async () => {
    setIsDownloadAuditLogsLoading(true);

    try {
      const response = await fetch(`/api/admin/envelopes/${encodeURIComponent(envelope.id)}/audit-log.pdf`);

      if (!response.ok) {
        throw new Error(`The audit log download failed with ${response.status}.`);
      }

      downloadFile({
        data: await response.blob(),
        filename: `${envelope.title} - Audit Logs.pdf`,
      });
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'Failed to download audit logs. Please try again later.',
        variant: 'destructive',
      });
    } finally {
      setIsDownloadAuditLogsLoading(false);
    }
  };

  return (
    <div>
      <SettingsHeader
        hideDivider
        title={envelope.title}
        badge={
          <>
            <DocumentStatus status={envelope.status} className="text-sm" />

            {envelope.deletedAt && <Badge variant="destructive">Deleted</Badge>}
          </>
        }
        subtitle={<>Document ID: {envelope.id}</>}
      />

      <div className="text-muted-foreground text-sm">
        <div>Created on: {formatDate(envelope.createdAt, DateTime.DATETIME_MED)}</div>

        <div>Last updated at: {formatDate(envelope.updatedAt, DateTime.DATETIME_MED)}</div>
      </div>

      <hr className="my-4" />

      <h2 className="font-semibold text-lg">Admin Actions</h2>

      <div className="mt-2 flex gap-x-4">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                loading={isResealDocumentLoading}
                disabled={envelope.recipients.some(
                  (recipient) =>
                    recipient.signingStatus !== SigningStatus.SIGNED &&
                    recipient.signingStatus !== SigningStatus.REJECTED &&
                    recipient.role !== RecipientRole.CC,
                )}
                onClick={() => void resealDocument()}
              >
                Reseal document
              </Button>
            </TooltipTrigger>

            <TooltipContent className="max-w-[40ch]">
              Attempts sealing the document again, useful for after a code change has occurred to resolve an erroneous
              document.
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <Button variant="outline" asChild>
          <Link href={`/admin/users/${envelope.userId}`}>Go to owner</Link>
        </Button>
      </div>

      <hr className="my-4" />
      <h2 className="font-semibold text-lg">Recipients</h2>

      <div className="mt-4">
        <AdminDocumentRecipientsTable
          envelopeId={envelope.id}
          isDocumentCompleted={Boolean(envelope.completedAt)}
          recipients={envelope.recipients}
        />
      </div>

      <hr className="my-4" />

      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-lg">Audit Logs</h2>

        <Button variant="outline" loading={isDownloadAuditLogsLoading} onClick={() => void onDownloadAuditLogsClick()}>
          {!isDownloadAuditLogsLoading && <DownloadIcon className="mr-1.5 h-4 w-4" />}
          Download Audit Logs
        </Button>
      </div>

      <Accordion type="single" collapsible className="mt-4 w-full">
        <AccordionItem value="audit-logs" className="rounded-lg border">
          <AccordionTrigger className="px-4">
            <h2 className="font-semibold text-lg">View Audit Logs</h2>
          </AccordionTrigger>

          <AccordionContent className="border-t px-4 pt-4">
            <AdminDocumentLogsTable envelopeId={envelope.id} />
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <hr className="my-4" />

      {envelope && <AdminDocumentDeleteDialog envelopeId={envelope.id} />}
    </div>
  );
}
