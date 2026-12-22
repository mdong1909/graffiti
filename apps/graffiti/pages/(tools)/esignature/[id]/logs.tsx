import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Card } from "@graffiti/ui/primitives/card";
import { Anchor, Box, Group, Text, Title } from "@mantine/core";
import { CaretLeftIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { DateTime } from "luxon";

import { toHref } from "~/client/url/href";
import { formatDocumentPath } from "~/tools/esignature/paths";

import { DocumentAuditLogDownloadButton } from "../../../../src/tools/esignature/documents/document-audit-log-download-button";
import { DocumentCertificateDownloadButton } from "../../../../src/tools/esignature/documents/document-certificate-download-button";
import { DocumentLogsTable } from "../../../../src/tools/esignature/documents/document-logs-table";
import {
  DocumentStatus as DocumentStatusComponent,
  FRIENDLY_STATUS_MAP,
} from "../../../../src/tools/esignature/documents/document-status";
import type { Props } from "./logs.server";

import classes from "~/tools/esignature/documents/team-documents.module.css";

const formatRecipientText = (recipient: Pick<Recipient, "email" | "name" | "role">) => {
  let text = recipient.email;

  if (recipient.name) {
    text = `${recipient.name} (${recipient.email})`;
  }

  return `[${recipient.role}] ${text}`;
};

export default function DocumentsLogsPage({ document, recipients, userId }: Props) {
  const documentInformation: Array<{ description: string; value: string }> = [
    {
      description: "Document title",
      value: document.title,
    },
    {
      description: "Document ID",
      value: document.envelopeId,
    },
    {
      description: "Document status",
      value: FRIENDLY_STATUS_MAP[document.status].label,
    },
    {
      description: "Created by",
      value: document.user.name
        ? `${document.user.name} (${document.user.email})`
        : document.user.email,
    },
    {
      description: "Date created",
      value: DateTime.fromJSDate(document.createdAt)
        .setLocale("en-US")
        .toLocaleString(DateTime.DATETIME_MED_WITH_SECONDS),
    },
    {
      description: "Last updated",
      value: DateTime.fromJSDate(document.updatedAt)
        .setLocale("en-US")
        .toLocaleString(DateTime.DATETIME_MED_WITH_SECONDS),
    },
    {
      description: "Time zone",
      value: document.documentMeta?.timezone ?? "N/A",
    },
  ];

  return (
    <div className={cn(classes.page, classes.detailPage)}>
      <Anchor
        c="accent"
        className={classes.backLink}
        renderRoot={(props) => (
          <Link href={toHref(formatDocumentPath(document.envelopeId))} {...props} />
        )}
      >
        <CaretLeftIcon size={24} className={classes.backIcon} />
        Document
      </Anchor>

      <div>
        <div>
          <h1 className={cn(classes.title, classes.logsTitle)} title={document.title}>
            {document.title}
          </h1>
        </div>
        <div className={classes.statusRow}>
          <Group mt={10} gap="lg">
            <DocumentStatusComponent
              inheritColor
              status={document.status}
              className={classes.dimmed}
            />
          </Group>
          <div className={classes.downloads}>
            <DocumentCertificateDownloadButton
              envelopeId={document.envelopeId}
              documentStatus={document.status}
            />

            <DocumentAuditLogDownloadButton envelopeId={document.envelopeId} />
          </div>
        </div>
      </div>

      <Box component="section" mt="lg">
        <Card className={classes.infoCard} degrees={45} gradient>
          {documentInformation.map((info, i) => (
            <Box fz="sm" key={i}>
              <Title order={3} fz="sm" fw={600}>
                {info.description}
              </Title>
              <Text size="sm" c="dimmed" truncate>
                {info.value}
              </Text>
            </Box>
          ))}

          <Box fz="sm">
            <Title order={3} fz="sm" fw={600}>
              Recipients
            </Title>
            <ul className={classes.infoList}>
              {recipients.map((recipient) => (
                <li key={`recipient-${recipient.id}`}>
                  <span>{formatRecipientText(recipient)}</span>
                </li>
              ))}
            </ul>
          </Box>
        </Card>
      </Box>

      <Box component="section" mt="lg">
        <DocumentLogsTable envelopeId={document.envelopeId} userId={userId} />
      </Box>
    </div>
  );
}
