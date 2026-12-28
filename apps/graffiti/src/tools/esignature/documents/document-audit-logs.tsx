import type { TDocumentAuditLog } from "@graffiti/shared/types/document-audit-logs.ts";
import {
  formatDocumentAuditLogAction,
  getAuditLogFileHash,
} from "@graffiti/shared/utils/document-audit-logs.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { SkeletonRows } from "@graffiti/ui/loading/Skeletons";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Mark } from "@graffiti/ui/Mark";
import { Notice } from "@graffiti/ui/Notice";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Button, Stack } from "@mantine/core";
import { ScrollIcon } from "@phosphor-icons/react";
import { DateTime } from "luxon";
import { useCallback, useEffect, useState } from "react";
import { useFateClient, useListView, useView, useViews } from "react-fate";
import type { ViewRef } from "react-fate";
import { UAParser } from "ua-parser-js";

import { FadeIn } from "~/client/ui/fade-in";

import { getAuditLogMark } from "./audit-log-marks";
import { DocumentCertificateDownloadButton } from "./document-certificate-download-button";
import { useEnvelopeScreenRefreshCount } from "./envelope-screen-refresh";
import { toDocumentAuditLog } from "./records";
import type { TDocumentPageEnvelope } from "./records";
import {
  DocumentAuditLogListView,
  DocumentAuditLogView,
  DocumentAuditLogsPageView,
  documentAuditLogsRequest,
} from "./views";

import classes from "./document-audit-logs.module.css";

type DocumentAuditLogsProps = {
  envelopeId: string;
  userId: number;
};

type DocumentAuditLogsSectionProps = {
  envelope: TDocumentPageEnvelope;
  userId: number;
};

/** Everything that happened to a request, under a file's details, with its certificate once it's signed. */
export const DocumentAuditLogsSection = ({ envelope, userId }: DocumentAuditLogsSectionProps) => (
  <Section
    title="Audit log"
    action={
      <DocumentCertificateDownloadButton
        estateId={envelope.estateId}
        envelopeId={envelope.id}
        documentStatus={envelope.status}
      />
    }
  >
    <DocumentAuditLogs envelopeId={envelope.id} userId={userId} />
  </Section>
);

/** Each thing that happened, the newest first, with who did it and where from. */
export const DocumentAuditLogs = ({ envelopeId, userId }: DocumentAuditLogsProps) => {
  const fate = useFateClient();
  const refreshCount = useEnvelopeScreenRefreshCount();

  const [pages, setPages] = useState<Array<AuditLogsPageRef>>([]);
  const [retryCount, setRetryCount] = useState(0);
  const [settled, setSettled] = useState<{ request: string; isError: boolean } | null>(null);
  const [isFetchingNextPage, setIsFetchingNextPage] = useState(false);

  const fetchPage = useCallback(
    async (cursor?: string) => {
      const { documentAuditLogs } = await fate.request(
        documentAuditLogsRequest({
          envelopeId,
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
    [fate, envelopeId],
  );

  // Reloads after a write from the page's dialogs (a resend adds an email), not only on mount.
  const request = JSON.stringify([envelopeId, refreshCount, retryCount]);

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

  return (
    <>
      {isLoading && pages.length === 0 && (
        <Box aria-busy>
          <SkeletonRows columns={1} count={3} lines={["60%", "40%"]} />
        </Box>
      )}

      {isLoadingError && (
        <Notice
          tone="danger"
          action={
            <Button
              variant="default"
              size="xs"
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              Try again
            </Button>
          }
        >
          Unable to load the audit logs
        </Notice>
      )}

      {pages.length > 0 && (
        <FadeIn>
          {firstPage?.count === 0 ? (
            <EmptyNote icon={ScrollIcon} bordered>
              Nothing has happened yet
            </EmptyNote>
          ) : (
            <Stack gap="sm" align="flex-start">
              <Box w="100%">
                <RowList bordered>
                  {pages.map((page, pageIndex) => (
                    <AuditLogsPage key={pageIndex} page={page} userId={userId} />
                  ))}
                </RowList>
              </Box>
              {nextCursor && (
                <LoadingButton
                  variant="default"
                  size="xs"
                  loading={isFetchingNextPage}
                  loadingLabel="Loading…"
                  onClick={() => void fetchNextPage()}
                >
                  Show older
                </LoadingButton>
              )}
            </Stack>
          )}
        </FadeIn>
      )}
    </>
  );
};

type AuditLogsPageRef = ViewRef<"DocumentAuditLogsPage">;

const AuditLogsPage = ({ page, userId }: { page: AuditLogsPageRef; userId: number }) => {
  const { timeZone } = useTimeClock();
  const auditLogsPage = useView(DocumentAuditLogsPageView, page);
  const [items = []] = useListView(DocumentAuditLogListView, auditLogsPage?.logs);
  const logs = useViews(
    DocumentAuditLogView,
    items.map(({ node }) => node),
  );

  return logs
    .map(toDocumentAuditLog)
    .filter((log) => log !== null)
    .map((log) => {
      const fileHash = getAuditLogFileHash(log);
      const source = describeSource(log);

      return (
        <ListRow
          key={log.id}
          isInFull
          mark={<Mark {...getAuditLogMark(log.type)} />}
          title={formatDocumentAuditLogAction(log, userId).description}
          summary={source || undefined}
          time={
            <time dateTime={log.createdAt.toISOString()}>
              {formatDate(log.createdAt, { ...DateTime.DATETIME_MED, timeZone })}
            </time>
          }
          detail={fileHash && <span className={classes.fileHash}>SHA-256: {fileHash}</span>}
        />
      );
    });
};

/** Who did it, from which browser and address. The server does some things itself, which come from nowhere. */
const describeSource = ({ name, email, userAgent, ipAddress }: TDocumentAuditLog) => {
  const browser = userAgent ? new UAParser(userAgent).getResult().browser.name : null;

  return [name, email, browser, ipAddress].filter(Boolean).join(" · ");
};
