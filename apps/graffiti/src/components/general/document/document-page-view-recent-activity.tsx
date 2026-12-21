import { DOCUMENT_AUDIT_LOG_TYPE } from '@graffiti/lib/types/document-audit-logs';
import { formatDocumentAuditLogAction } from '@graffiti/lib/utils/document-audit-logs';
import { AnimateGenericFadeInOut } from '@graffiti/ui/components/animate/animate-generic-fade-in-out';
import { cn } from '@graffiti/ui/lib/utils';
import { AlertTriangle, CheckCheckIcon, CheckIcon, Loader, MailOpen } from 'lucide-react';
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
    <section className="flex flex-col rounded-xl border border-border bg-widget dark:bg-background">
      <div className="flex flex-row items-center justify-between border-b px-4 py-3">
        <h1 className="font-medium text-foreground">Recent activity</h1>

        {/* Can add dropdown menu here for additional options. */}
      </div>

      {isLoading && (
        <div className="flex h-full items-center justify-center py-16">
          <Loader className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {isLoadingError && (
        <div className="flex h-full flex-col items-center justify-center py-16">
          <p className="text-foreground/80 text-sm">Unable to load document history</p>
          <button
            type="button"
            onClick={async () => refetch()}
            className="mt-2 text-foreground/70 text-sm hover:text-muted-foreground"
          >
            Click here to retry
          </button>
        </div>
      )}

      <AnimateGenericFadeInOut>
        {data && (
          <ul role="list" className="space-y-6 p-4">
            {hasNextPage && (
              <li className="relative flex gap-x-4">
                <div className="absolute top-0 -bottom-6 left-0 flex w-6 justify-center">
                  <div className="w-px bg-border" />
                </div>

                <div className="relative flex h-6 w-6 flex-none items-center justify-center bg-widget">
                  <div className="h-1.5 w-1.5 rounded-full bg-widget ring-1 ring-gray-300 dark:ring-neutral-600" />
                </div>

                <button
                  type="button"
                  onClick={async () => fetchNextPage()}
                  className="text-foreground/70 text-xs hover:text-muted-foreground"
                >
                  {isFetchingNextPage ? 'Loading...' : 'Load older activity'}
                </button>
              </li>
            )}

            {hasNoActivity && (
              <div className="flex items-center justify-center py-4">
                <p className="text-muted-foreground/70 text-sm">No recent activity</p>
              </div>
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
        <li key={auditLog.id} className="relative flex gap-x-4">
          <div
            className={cn(
              isLastPage && auditLogIndex === documentAuditLogs.length - 1 ? 'h-6' : '-bottom-6',
              'absolute top-0 left-0 flex w-6 justify-center',
            )}
          >
            <div className="w-px bg-border" />
          </div>

          <div className="relative flex h-6 w-6 flex-none items-center justify-center bg-widget text-foreground/40">
            {match(auditLog.type)
              .with(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_COMPLETED, () => (
                <div className="rounded-full border border-gray-300 bg-widget p-1 dark:border-neutral-600">
                  <CheckCheckIcon className="h-3 w-3" aria-hidden="true" />
                </div>
              ))
              .with(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED, () => (
                <div className="rounded-full border border-gray-300 bg-widget p-1 dark:border-neutral-600">
                  <CheckIcon className="h-3 w-3" aria-hidden="true" />
                </div>
              ))
              .with(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_REJECTED, () => (
                <div className="rounded-full border border-gray-300 bg-widget p-1 dark:border-neutral-600">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                </div>
              ))
              .with(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_OPENED, () => (
                <div className="rounded-full border border-gray-300 bg-widget p-1 dark:border-neutral-600">
                  <MailOpen className="h-3 w-3" aria-hidden="true" />
                </div>
              ))
              .otherwise(() => (
                <div className="h-1.5 w-1.5 rounded-full bg-widget ring-1 ring-gray-300 dark:ring-neutral-600" />
              ))}
          </div>

          <p
            className="flex-auto truncate py-0.5 text-muted-foreground text-xs leading-5 dark:text-muted-foreground/70"
            title={formatDocumentAuditLogAction(auditLog, userId).description}
          >
            {formatDocumentAuditLogAction(auditLog, userId).description}
          </p>

          <time className="flex-none py-0.5 text-muted-foreground text-xs leading-5 dark:text-muted-foreground/70">
            {DateTime.fromJSDate(auditLog.createdAt).toRelative({ style: 'short' })}
          </time>
        </li>
      ))}
    </>
  );
};
