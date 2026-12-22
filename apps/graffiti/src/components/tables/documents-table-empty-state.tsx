import { ExtendedDocumentStatus } from '@graffiti/db/extended-document-status';
import { Stack, Text, Title } from '@mantine/core';
import { BirdIcon, CheckCircleIcon, HourglassSimpleLowIcon, XCircleIcon } from '@phosphor-icons/react';
import { match } from 'ts-pattern';

import classes from './tables.module.css';

export type DocumentsTableEmptyStateProps = { status: ExtendedDocumentStatus };

export const DocumentsTableEmptyState = ({ status }: DocumentsTableEmptyStateProps) => {
  const {
    title,
    message,
    icon: Icon,
  } = match(status)
    .with(ExtendedDocumentStatus.COMPLETED, () => ({
      title: 'Nothing to do',
      message:
        'There are no completed documents yet. Documents that you have created or received will appear here once completed.',
      icon: CheckCircleIcon,
    }))
    .with(ExtendedDocumentStatus.DRAFT, () => ({
      title: 'No active drafts',
      message: 'There are no active drafts at the current moment. You can upload a document to start drafting.',
      icon: CheckCircleIcon,
    }))
    .with(ExtendedDocumentStatus.CANCELLED, () => ({
      title: 'Nothing cancelled',
      message:
        'There are no cancelled documents. Documents you cancel will remain here as a record that they were distributed.',
      icon: XCircleIcon,
    }))
    .with(ExtendedDocumentStatus.REJECTED, () => ({
      title: 'No rejected documents',
      message: 'There are no rejected documents. Documents that a recipient declines to sign will appear here.',
      icon: XCircleIcon,
    }))
    .with(ExtendedDocumentStatus.EXPIRED, () => ({
      title: 'No expired documents',
      message:
        'There are no documents with expired signing links. You can redistribute a document to renew its expiration.',
      icon: HourglassSimpleLowIcon,
    }))
    .with(ExtendedDocumentStatus.ALL, () => ({
      title: `We're all empty`,
      message: 'You have not yet created or received any documents. To create a document please upload one.',
      icon: BirdIcon,
    }))
    .otherwise(() => ({
      title: 'Nothing to do',
      message: 'All documents have been processed. Any new documents that are sent or received will show here.',
      icon: CheckCircleIcon,
    }));

  return (
    <Stack className={classes.emptyState} align="center" justify="center" gap="md" data-testid="empty-document-state">
      <Icon size={48} weight="duotone" strokeWidth={1.5} />

      <div className={classes.emptyStateText}>
        <Title order={3} size="lg" fw={600} c="inherit">
          {title}
        </Title>

        <Text mt="xs" maw="60ch" inherit>
          {message}
        </Text>
      </div>
    </Stack>
  );
};
