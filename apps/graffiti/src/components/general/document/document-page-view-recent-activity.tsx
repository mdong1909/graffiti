import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { formatDocumentAuditLogAction } from "@graffiti/shared/utils/document-audit-logs.ts";
import { AnimateGenericFadeInOut } from "@graffiti/ui/components/animate/animate-generic-fade-in-out";
import { Button } from "@graffiti/ui/primitives/button";
import { EmptyNote } from "@graffiti/ui/primitives/empty-note";
import { EventLine } from "@graffiti/ui/primitives/event-line";
import { Mark } from "@graffiti/ui/primitives/mark";
import type { MarkColor } from "@graffiti/ui/primitives/mark";
import { Notice } from "@graffiti/ui/primitives/notice";
import { Section } from "@graffiti/ui/primitives/section";
import { SkeletonRows } from "@graffiti/ui/primitives/skeletons";
import { Anchor, Box } from "@mantine/core";
import {
  CheckIcon,
  ChecksIcon,
  ClockCounterClockwiseIcon,
  DotOutlineIcon,
  EnvelopeOpenIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { DateTime } from "luxon";
import { useCallback, useEffect, useState } from "react";
import { useFateClient, useListView, useView, useViews } from "react-fate";
import type { ViewRef } from "react-fate";
import { match } from "ts-pattern";

import { useEnvelopeScreenRefreshCount } from "~/client/envelope/envelope-screen-refresh";
import { toDocumentAuditLog } from "~/client/envelope/records";
import {
  DocumentAuditLogListView,
  DocumentAuditLogsPageView,
  DocumentAuditLogView,
  documentAuditLogsRequest,
} from "~/client/envelope/views";
import { useCurrentTeam } from "~/providers/team";

import classes from "./document-page-view-recent-activity.module.css";

export type DocumentPageViewRecentActivityProps = {
  envelopeId: string;
  userId: number;
};

export const DocumentPageViewRecentActivity = ({
  envelopeId,
  userId,
}: DocumentPageViewRecentActivityProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();
  const refreshCount = useEnvelopeScreenRefreshCount();

  const [pages, setPages] = useState<Array<AuditLogsPageRef>>([]);
  const [retryCount, setRetryCount] = useState(0);
  const [settled, setSettled] = useState<{ request: string; isError: boolean } | null>(null);
  const [isFetchingNextPage, setIsFetchingNextPage] = useState(false);

  const fetchPage = useCallback(
    async (cursor?: string) => {
      const { documentAuditLogs } = await fate.request(
        documentAuditLogsRequest(team.url, {
          envelopeId,
          filterForRecentActivity: true,
          orderByColumn: "createdAt",
          orderByDirection: "asc",
          perPage: 10,
          cursor,
        }),
        { mode: "network-only" },
      );

      if (!documentAuditLogs) {
        throw new Error("Document not found");
      }

      return documentAuditLogs;
    },
    [fate, team.url, envelopeId],
  );

  // Reloads after a write from the page's dialogs (a resend adds an email event), not only on mount.
  const request = JSON.stringify([team.url, envelopeId, refreshCount, retryCount]);

  useEffect(() => {
    let isCurrent = true;

    fetchPage()
      .then((page) => {
        if (isCurrent) {
          setPages([page]);
          setSettled({
            request,
            isError: false,
          });
        }
      })
      .catch(() => {
        if (isCurrent) {
          setSettled({
            request,
            isError: true,
          });
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [fetchPage, request]);

  const isLoading = settled?.request !== request;
  const isLoadingError = !isLoading && settled?.isError === true;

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
    <Section title="Recent activity">
      {isLoading && (
        <Box aria-busy>
          <SkeletonRows count={3} avatar={20} lines={["80%"]} />
        </Box>
      )}

      {isLoadingError && (
        <Notice
          tone="danger"
          action={
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              Try again
            </Button>
          }
        >
          Unable to load document history
        </Notice>
      )}

      <AnimateGenericFadeInOut>
        {data && (
          <ul role="list" className={classes.timeline}>
            {hasNextPage && (
              <li>
                <Anchor
                  component="button"
                  type="button"
                  size="xs"
                  c="dimmed"
                  onClick={async () => fetchNextPage()}
                >
                  {isFetchingNextPage ? "Loading..." : "Load older activity"}
                </Anchor>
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
              <RecentActivityPage key={pageIndex} page={page} userId={userId} />
            ))}
          </ul>
        )}
      </AnimateGenericFadeInOut>
    </Section>
  );
};

type AuditLogsPageRef = ViewRef<"DocumentAuditLogsPage">;

const RecentActivityPage = ({ page, userId }: { page: AuditLogsPageRef; userId: number }) => {
  const auditLogsPage = useView(DocumentAuditLogsPageView, page);
  const [items = []] = useListView(DocumentAuditLogListView, auditLogsPage?.logs);
  const logs = useViews(
    DocumentAuditLogView,
    items.map(({ node }) => node),
  );

  const documentAuditLogs = logs.map(toDocumentAuditLog).filter((log) => log !== null);

  return (
    <>
      {documentAuditLogs.map((auditLog) => {
        const { description } = formatDocumentAuditLogAction(auditLog, userId);
        const { color, icon } = activityMark(auditLog.type);

        return (
          <li key={auditLog.id}>
            <EventLine
              mark={<Mark size="xs" color={color} icon={icon} />}
              title={description}
              time={
                <time dateTime={auditLog.createdAt.toISOString()}>
                  {DateTime.fromJSDate(auditLog.createdAt).toRelative({ style: "short" })}
                </time>
              }
            >
              {description}
            </EventLine>
          </li>
        );
      })}
    </>
  );
};

const activityMark = (type: string): { color: MarkColor; icon: Icon } =>
  match(type)
    .with(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_COMPLETED, () => ({
      color: "positive" as const,
      icon: ChecksIcon,
    }))
    .with(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED, () => ({
      color: "positive" as const,
      icon: CheckIcon,
    }))
    .with(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_REJECTED, () => ({
      color: "red" as const,
      icon: WarningIcon,
    }))
    .with(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_OPENED, () => ({
      color: "blue" as const,
      icon: EnvelopeOpenIcon,
    }))
    .otherwise(() => ({ color: "gray" as const, icon: DotOutlineIcon }));
