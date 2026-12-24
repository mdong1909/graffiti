import { downloadFile } from "@graffiti/client/download-file.ts";
import { DocumentStatus, RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { EntityPage } from "@graffiti/shell/layouts/EntityPage.tsx";
import { Badge } from "@graffiti/ui/Badge";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { Mark } from "@graffiti/ui/Mark";
import { Notice } from "@graffiti/ui/Notice";
import { PageFact } from "@graffiti/ui/PageFact";
import { Section } from "@graffiti/ui/Section";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { Accordion, Button, Group, Text } from "@mantine/core";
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

import { AdminDocumentDeleteDialog } from "~/client/admin/admin-document-delete-dialog";
import { AdminDocumentLogsTable } from "~/client/admin/admin-document-logs-table";
import { AdminDocumentRecipientsTable } from "~/client/admin/admin-document-recipients-table";
import { AdminResultView } from "~/client/admin/documents-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import {
  DOCUMENT_STATUS_MARK_COLORS,
  DocumentStatusBadge,
} from "~/tools/esignature/documents/document-status";

import type { Props } from "./[id].server";

import classes from "~/client/admin/admin-pages.module.css";

export default function AdminDocumentDetailsPage({ envelope }: Props) {
  const fate = useFateClient();
  const isDraft = envelope.status === DocumentStatus.DRAFT;
  const hasCertificate =
    envelope.status === DocumentStatus.COMPLETED || envelope.status === DocumentStatus.REJECTED;

  const [isResealDocumentLoading, setIsResealDocumentLoading] = useState(false);
  const [isCertificateLoading, setIsCertificateLoading] = useState(false);
  const [resealResult, setResealResult] = useState<"started" | "failed" | null>(null);
  const [hasCertificateFailed, setHasCertificateFailed] = useState(false);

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

  const onDownloadCertificateClick = async () => {
    setIsCertificateLoading(true);
    setHasCertificateFailed(false);

    try {
      const response = await fetch(
        `/api/admin/envelopes/${encodeURIComponent(envelope.id)}/certificate.pdf`,
      );

      if (!response.ok) {
        throw new Error(`The certificate download failed with ${response.status}.`);
      }

      downloadFile({
        data: await response.blob(),
        filename: `${envelope.title} - Certificate.pdf`,
      });
    } catch {
      setHasCertificateFailed(true);
    } finally {
      setIsCertificateLoading(false);
    }
  };

  return (
    <div className={classes.entityPage}>
      <EntityPage
        mark={
          <Mark
            size="lg"
            color={DOCUMENT_STATUS_MARK_COLORS[envelope.status]}
            icon={FileTextIcon}
          />
        }
        title={envelope.title}
        handle={envelope.id}
        badge={
          <>
            <DocumentStatusBadge status={envelope.status} />

            {envelope.deletedAt && <Badge tone="danger">Deleted</Badge>}
          </>
        }
        facts={[
          [
            {
              label: "Owner",
              value: (
                <PageFact icon={UserIcon}>
                  <Link className={classes.tableLink} href={`/admin/users/${envelope.userId}`}>
                    {envelope.user.name || envelope.user.email}
                  </Link>
                </PageFact>
              ),
            },
          ],
          [
            {
              label: "Created",
              value: (
                <PageFact icon={CalendarBlankIcon}>
                  {formatDate(envelope.createdAt, DateTime.DATETIME_MED)}
                </PageFact>
              ),
            },
            {
              label: "Last updated",
              value: (
                <PageFact icon={ClockIcon}>
                  {formatDate(envelope.updatedAt, DateTime.DATETIME_MED)}
                </PageFact>
              ),
            },
            envelope.completedAt && {
              label: "Completed",
              value: (
                <PageFact icon={CheckCircleIcon}>
                  {formatDate(envelope.completedAt, DateTime.DATETIME_MED)}
                </PageFact>
              ),
            },
          ],
        ]}
        actions={
          <Group gap="xs" wrap="nowrap">
            <Button
              variant="default"
              size="xs"
              component={Link}
              href={`/admin/users/${envelope.userId}`}
            >
              Go to owner
            </Button>
          </Group>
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
                  variant="default"
                  size="xs"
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
          {!isDraft && envelope.recipients.length > 0 && (
            <Notice tone="info" className={classes.lockedNotice}>
              This document has been sent, so its recipients can no longer be changed or removed.
            </Notice>
          )}

          <AdminDocumentRecipientsTable
            envelopeId={envelope.id}
            isDraft={isDraft}
            recipients={envelope.recipients}
          />
        </Section>

        <Section
          title="Audit logs"
          action={
            <Group gap="sm" wrap="nowrap">
              <ControlNote>
                {hasCertificateFailed &&
                  "Failed to download the certificate. Please try again later."}
              </ControlNote>

              <Button
                variant="default"
                size="xs"
                loading={isCertificateLoading}
                disabled={!hasCertificate}
                onClick={() => void onDownloadCertificateClick()}
              >
                {!isCertificateLoading && (
                  <DownloadSimpleIcon size={16} className={classes.buttonIcon} />
                )}
                Download Certificate
              </Button>
            </Group>
          }
        >
          <Accordion className={classes.auditAccordion}>
            <Accordion.Item value="audit-logs" className={classes.auditItem}>
              <Accordion.Control className={classes.auditControl}>
                <Text component="span" fw={500} size="sm">
                  View Audit Logs
                </Text>
              </Accordion.Control>

              <Accordion.Panel className={classes.auditContent}>
                <AdminDocumentLogsTable envelopeId={envelope.id} />
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        </Section>

        <Section title="Document" card>
          {isDraft ? (
            <AdminDocumentDeleteDialog envelopeId={envelope.id} />
          ) : (
            <SettingsRow
              label="Delete Document"
              description="Only drafts can be deleted. A document that has been sent stays on record."
            />
          )}
        </Section>
      </EntityPage>
    </div>
  );
}
