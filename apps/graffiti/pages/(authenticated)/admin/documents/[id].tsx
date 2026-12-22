import { downloadFile } from "@graffiti/client/download-file.ts";
import { RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@graffiti/ui/primitives/accordion";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { EntityPage } from "@graffiti/ui/primitives/entity-page";
import { Mark } from "@graffiti/ui/primitives/mark";
import { Section } from "@graffiti/ui/primitives/section";
import { SettingsRow } from "@graffiti/ui/primitives/settings-row";
import { Group, Text } from "@mantine/core";
import {
  CalendarBlankIcon,
  CheckCircleIcon,
  ClockIcon,
  DownloadSimpleIcon,
  FileTextIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { DateTime } from "luxon";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { AdminResultView } from "~/client/admin/documents-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { AdminDocumentDeleteDialog } from "~/components/dialogs/admin-document-delete-dialog";
import {
  DOCUMENT_STATUS_MARK_COLORS,
  DocumentStatusBadge,
} from "~/components/general/document/document-status";
import { AdminDocumentLogsTable } from "~/components/tables/admin-document-logs-table";
import { AdminDocumentRecipientsTable } from "~/components/tables/admin-document-recipients-table";

import type { Props } from "./[id].server";

import classes from "~/components/pages/admin/admin-pages.module.css";

export default function AdminDocumentDetailsPage({ envelope }: Props) {
  const fate = useFateClient();

  const [isResealDocumentLoading, setIsResealDocumentLoading] = useState(false);
  const [isDownloadAuditLogsLoading, setIsDownloadAuditLogsLoading] = useState(false);
  const [resealResult, setResealResult] = useState<"started" | "failed" | null>(null);
  const [hasAuditLogsDownloadFailed, setHasAuditLogsDownloadFailed] = useState(false);

  const resealDocument = async () => {
    setIsResealDocumentLoading(true);
    setResealResult(null);

    try {
      await unwrapMutation(
        fate.mutations.adminDocument.reseal({
          input: {
            id: envelope.id,
          },
          view: AdminResultView,
        }),
      );

      setResealResult("started");
    } catch {
      setResealResult("failed");
    } finally {
      setIsResealDocumentLoading(false);
    }
  };

  const onDownloadAuditLogsClick = async () => {
    setIsDownloadAuditLogsLoading(true);
    setHasAuditLogsDownloadFailed(false);

    try {
      const response = await fetch(
        `/api/admin/envelopes/${encodeURIComponent(envelope.id)}/audit-log.pdf`,
      );

      if (!response.ok) {
        throw new Error(`The audit log download failed with ${response.status}.`);
      }

      downloadFile({
        data: await response.blob(),
        filename: `${envelope.title} - Audit Logs.pdf`,
      });
    } catch {
      setHasAuditLogsDownloadFailed(true);
    } finally {
      setIsDownloadAuditLogsLoading(false);
    }
  };

  return (
    <EntityPage
      mark={
        <Mark size="lg" color={DOCUMENT_STATUS_MARK_COLORS[envelope.status]} icon={FileTextIcon} />
      }
      title={envelope.title}
      handle={envelope.id}
      badge={
        <>
          <DocumentStatusBadge status={envelope.status} />

          {envelope.deletedAt && <Badge variant="destructive">Deleted</Badge>}
        </>
      }
      facts={[
        [
          {
            label: "Owner",
            icon: UserIcon,
            value: (
              <Link className={classes.tableLink} href={`/admin/users/${envelope.userId}`}>
                {envelope.user.name || envelope.user.email}
              </Link>
            ),
          },
        ],
        [
          {
            label: "Created",
            icon: CalendarBlankIcon,
            value: formatDate(envelope.createdAt, DateTime.DATETIME_MED),
          },
          {
            label: "Last updated",
            icon: ClockIcon,
            value: formatDate(envelope.updatedAt, DateTime.DATETIME_MED),
          },
          envelope.completedAt && {
            label: "Completed",
            icon: CheckCircleIcon,
            value: formatDate(envelope.completedAt, DateTime.DATETIME_MED),
          },
        ],
      ]}
      actions={
        <Button variant="outline" size="sm" asChild>
          <Link href={`/admin/users/${envelope.userId}`}>Go to owner</Link>
        </Button>
      }
    >
      <Section title="Sealing" card>
        <SettingsRow
          label="Reseal document"
          description="Attempts sealing the document again, useful for after a code change has occurred to resolve an erroneous document. Every signer must have signed or rejected first."
          actions={
            <Group gap="sm" wrap="nowrap">
              {resealResult === "failed" ? (
                <ControlNote>Failed to reseal document</ControlNote>
              ) : (
                <ControlNote tone="positive">
                  {resealResult === "started" && "The document is being sealed in the background"}
                </ControlNote>
              )}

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
            </Group>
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
          <Group gap="sm" wrap="nowrap">
            <ControlNote>
              {hasAuditLogsDownloadFailed &&
                "Failed to download audit logs. Please try again later."}
            </ControlNote>

            <Button
              variant="outline"
              size="sm"
              loading={isDownloadAuditLogsLoading}
              onClick={() => void onDownloadAuditLogsClick()}
            >
              {!isDownloadAuditLogsLoading && (
                <DownloadSimpleIcon size={16} className={classes.buttonIcon} />
              )}
              Download Audit Logs
            </Button>
          </Group>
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
    </EntityPage>
  );
}
