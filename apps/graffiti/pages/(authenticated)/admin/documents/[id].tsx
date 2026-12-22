import { RecipientRole, SigningStatus } from '@graffiti/db/enums';
import { downloadFile } from '@graffiti/lib/client-only/download-file';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@graffiti/ui/primitives/accordion';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { Section, Sections } from '@graffiti/ui/primitives/section';
import { SettingsRow } from '@graffiti/ui/primitives/settings-row';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Text } from '@mantine/core';
import { DownloadSimpleIcon } from '@phosphor-icons/react';
import { Link } from '@void/react';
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
import classes from '~/components/pages/admin/admin-pages.module.css';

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
            <Text component="div" size="sm">
              <DocumentStatus status={envelope.status} />
            </Text>

            {envelope.deletedAt && <Badge variant="destructive">Deleted</Badge>}
          </>
        }
        subtitle={<>Document ID: {envelope.id}</>}
      />

      <Sections>
        <Section title="Details" card>
          <SettingsRow label="Created" value={formatDate(envelope.createdAt, DateTime.DATETIME_MED)} />
          <SettingsRow label="Last updated" value={formatDate(envelope.updatedAt, DateTime.DATETIME_MED)} />
          <SettingsRow
            label="Owner"
            actions={
              <Button variant="outline" size="sm" asChild>
                <Link href={`/admin/users/${envelope.userId}`}>Go to owner</Link>
              </Button>
            }
          />
        </Section>

        <Section title="Sealing" card>
          <SettingsRow
            label="Reseal document"
            description="Attempts sealing the document again, useful for after a code change has occurred to resolve an erroneous document. Every signer must have signed or rejected first."
            actions={
              <Button
                variant="outline"
                size="sm"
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
            }
          />
        </Section>

        <Section title="Recipients">
          <AdminDocumentRecipientsTable
            envelopeId={envelope.id}
            isDocumentCompleted={Boolean(envelope.completedAt)}
            recipients={envelope.recipients}
          />
        </Section>

        <Section
          title="Audit logs"
          action={
            <Button
              variant="outline"
              size="sm"
              loading={isDownloadAuditLogsLoading}
              onClick={() => void onDownloadAuditLogsClick()}
            >
              {!isDownloadAuditLogsLoading && <DownloadSimpleIcon size={16} className={classes.buttonIcon} />}
              Download Audit Logs
            </Button>
          }
        >
          <Accordion type="single" collapsible className={classes.auditAccordion}>
            <AccordionItem value="audit-logs" className={classes.auditItem}>
              <AccordionTrigger className={classes.auditControl}>
                <Text component="span" fw={500} size="sm">
                  View Audit Logs
                </Text>
              </AccordionTrigger>

              <AccordionContent className={classes.auditContent}>
                <AdminDocumentLogsTable envelopeId={envelope.id} />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </Section>

        <Section title="Document" card>
          <AdminDocumentDeleteDialog envelopeId={envelope.id} />
        </Section>
      </Sections>
    </div>
  );
}
