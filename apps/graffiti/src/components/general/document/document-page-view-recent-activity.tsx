import { DOCUMENT_AUDIT_LOG_TYPE } from '@graffiti/lib/types/document-audit-logs';
import { formatDocumentAuditLogAction } from '@graffiti/lib/utils/document-audit-logs';
import { AnimateGenericFadeInOut } from '@graffiti/ui/components/animate/animate-generic-fade-in-out';
import { EmptyNote } from '@graffiti/ui/primitives/empty-note';
import { SkeletonRows } from '@graffiti/ui/primitives/skeletons';
import { Box } from '@mantine/core';
import { CheckIcon, ChecksIcon, ClockCounterClockwiseIcon, EnvelopeOpenIcon, WarningIcon } from '@phosphor-icons/react';
import { DateTime } from 'luxon';
import { useCallback, useEffect, useState } from 'react';
import { useFateClient, useListView, useView, useViews } from 'react-fate';
import type { ViewRef } from 'react-fate';
import { match } from 'ts-pattern';

import { useEnvelopeScreenRefreshCount } from '~/client/envelope/envelope-screen-refresh';
import { toDocumentAuditLog } from '~/client/envelope/records';
import {
  DocumentAuditLogListView,
  DocumentAuditLogsPageView,
  DocumentAuditLogView,
  documentAuditLogsRequest,
} from '~/client/envelope/views';
import { useCurrentTeam } from '~/providers/team';

import cardClasses from './document-page-view-card.module.css';
import classes from './document-page-view-recent-activity.module.css';

export type DocumentPageViewRecentActivityProps = {
  envelopeId: string;
  userId: number;
};

export const DocumentPageViewRecentActivity = ({ envelopeId, userId }: DocumentPageViewRecentActivityProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();
  const refreshCount = useEnvelopeScreenRefreshCount();

  const [pages, setPages] = useState<Array<AuditLogsPageRef>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingError, setIsLoadingError] = useState(false);
  const [isFetchingNextPage, setIsFetchingNextPage] = useState(false);

  const fetchPage = useCallback(
    async (cursor?: string) => {
      const { documentAuditLogs } = await fate.request(
        documentAuditLogsRequest(team.url, {
          envelopeId,
          filterForRecentActivity: true,
          orderByColumn: 'createdAt',
          orderByDirection: 'asc',
          perPage: 10,
          cursor,
        }),
        { mode: 'network-only' },
      );

      if (!documentAuditLogs) {
        throw new Error('Document not found');
      }

      return documentAuditLogs;
    },
    [fate, team.url, envelopeId],
  );

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setIsLoadingError(false);

    try {
      setPages([await fetchPage()]);
    } catch {
      setIsLoadingError(true);
    } finally {
      setIsLoading(false);
    }
  }, [fetchPage]);

  // Reloads after a write from the page's dialogs (a resend adds an email event), not only on mount.
  useEffect(() => {
    void refetch();
  }, [refetch, refreshCount]);

  const lastPage = useView(DocumentAuditLogsPageView, pages.at(-1) ?? null);
  const nextCursor = lastPage?.nextCursor ?? null;
  const hasNextPage = nextCursor !== null;
  const firstPage = useView(DocumentAuditLogsPageView, pages.at(0) ?? null);

  const fetchNextPage = async () => {
    if (!nextCursor) {
      return;
    }

    setIsFetchingNextPage(true);

    try {
      const page = await fetchPage(nextCursor);

      setPages((previous) => [...previous, page]);
    } finally {
      setIsFetchingNextPage(false);
    }
  };

  const data = pages.length > 0 ? pages : null;
  const hasNoActivity = pages.length === 1 && firstPage?.count === 0;

  return (
    <section className={cardClasses.card}>
      <div className={cardClasses.header} data-bordered>
        <h1 className={cardClasses.title}>Recent activity</h1>

        {/* Can add dropdown menu here for additional options. */}
      </div>

      {isLoading && (
        <Box p="md" aria-busy>
          <SkeletonRows count={3} avatar={24} lines={['80%']} />
        </Box>
      )}

      {isLoadingError && (
        <div className={classes.state}>
          <p className={classes.errorText}>Unable to load document history</p>
          <button type="button" onClick={async () => refetch()} className={classes.retry}>
            Click here to retry
          </button>
        </div>
      )}

      <AnimateGenericFadeInOut>
        {data && (
          <ul role="list" className={classes.timeline}>
            {hasNextPage && (
              <li className={classes.entry}>
                <div className={classes.line}>
                  <div className={classes.lineRule} />
                </div>

                <div className={classes.marker}>
                  <div className={classes.dot} />
                </div>

                <button type="button" onClick={async () => fetchNextPage()} className={classes.loadMore}>
                  {isFetchingNextPage ? 'Loading...' : 'Load older activity'}
                </button>
              </li>
            )}

            {hasNoActivity && (
              <li>
                <EmptyNote icon={ClockCounterClockwiseIcon} flush>
                  No recent activity
                </EmptyNote>
              </li>
            )}

            {pages.map((page, pageIndex) => (
              <RecentActivityPage
                key={pageIndex}
                page={page}
                isLastPage={pageIndex === pages.length - 1}
                userId={userId}
              />
            ))}
          </ul>
        )}
      </AnimateGenericFadeInOut>
    </section>
  );
};

type AuditLogsPageRef = ViewRef<'DocumentAuditLogsPage'>;

const RecentActivityPage = ({
  page,
  isLastPage,
  userId,
}: {
  page: AuditLogsPageRef;
  isLastPage: boolean;
  userId: number;
}) => {
  const auditLogsPage = useView(DocumentAuditLogsPageView, page);
  const [items = []] = useListView(DocumentAuditLogListView, auditLogsPage?.logs);
  const logs = useViews(
    DocumentAuditLogView,
    items.map(({ node }) => node),
  );

  const documentAuditLogs = logs.map(toDocumentAuditLog).filter((log) => log !== null);

  return (
    <>
      {documentAuditLogs.map((auditLog, auditLogIndex) => (
        <li key={auditLog.id} className={classes.entry}>
          <div
            className={classes.line}
            data-last={(isLastPage && auditLogIndex === documentAuditLogs.length - 1) || undefined}
          >
            <div className={classes.lineRule} />
          </div>

          <div className={classes.marker} data-faded>
            {match(auditLog.type)
              .with(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_COMPLETED, () => (
                <div className={classes.iconRing}>
                  <ChecksIcon size={12} weight="bold" aria-hidden="true" />
                </div>
              ))
              .with(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED, () => (
                <div className={classes.iconRing}>
                  <CheckIcon size={12} weight="bold" aria-hidden="true" />
                </div>
              ))
              .with(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_REJECTED, () => (
                <div className={classes.iconRing}>
                  <WarningIcon size={12} weight="bold" aria-hidden="true" />
                </div>
              ))
              .with(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_OPENED, () => (
                <div className={classes.iconRing}>
                  <EnvelopeOpenIcon size={12} weight="bold" aria-hidden="true" />
                </div>
              ))
              .otherwise(() => (
                <div className={classes.dot} />
              ))}
          </div>

          <p className={classes.description} title={formatDocumentAuditLogAction(auditLog, userId).description}>
            {formatDocumentAuditLogAction(auditLog, userId).description}
          </p>

          <time className={classes.time}>{DateTime.fromJSDate(auditLog.createdAt).toRelative({ style: 'short' })}</time>
        </li>
      ))}
    </>
  );
};
