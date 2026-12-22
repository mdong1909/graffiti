import { useSessionStorage } from "@graffiti/client/hooks/use-session-storage.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { Avatar, AvatarFallback, AvatarImage } from "@graffiti/ui/primitives/avatar";
import { Button } from "@graffiti/ui/primitives/button";
import type { RowSelectionState } from "@graffiti/ui/primitives/data-table";
import { Box, Group } from "@mantine/core";
import { XIcon } from "@phosphor-icons/react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { useCurrentTeam } from "../../../src/client/team/team-provider";
import { EnvelopeScreenRefreshProvider } from "../../../src/tools/esignature/documents/envelope-screen-refresh";
import { LeftSignersNotice } from "../../../src/tools/esignature/documents/left-signers-notice";
import { DocumentSearch } from "../../../src/tools/esignature/documents/list/document-search";
import {
  applyDocumentsSearchParams,
  parseDocumentsSearchParams,
  useDocumentsSearchParams,
} from "../../../src/tools/esignature/documents/list/documents-search-params";
import { DocumentsTable } from "../../../src/tools/esignature/documents/list/documents-table";
import { DocumentsTableEmptyState } from "../../../src/tools/esignature/documents/list/documents-table-empty-state";
import { DocumentsTablePeriodFilter } from "../../../src/tools/esignature/documents/list/documents-table-period-filter";
import { DocumentsTableSenderFilter } from "../../../src/tools/esignature/documents/list/documents-table-sender-filter";
import { DocumentsTableStatusFilter } from "../../../src/tools/esignature/documents/list/documents-table-status-filter";
import { EnvelopeDropZoneWrapper } from "../../../src/tools/esignature/documents/list/envelope-drop-zone-wrapper";
import { EnvelopeUploadButton } from "../../../src/tools/esignature/documents/list/envelope-upload-button";
import { EnvelopesBulkCancelDialog } from "../../../src/tools/esignature/documents/list/envelopes-bulk-cancel-dialog";
import { EnvelopesBulkDeleteDialog } from "../../../src/tools/esignature/documents/list/envelopes-bulk-delete-dialog";
import { EnvelopesBulkDownloadDialog } from "../../../src/tools/esignature/documents/list/envelopes-bulk-download-dialog";
import type { EnvelopeBulkDownloadItem } from "../../../src/tools/esignature/documents/list/envelopes-bulk-download-dialog";
import { EnvelopesTableBulkActionBar } from "../../../src/tools/esignature/documents/list/envelopes-table-bulk-action-bar";
import { parsePendingSignatures } from "../../../src/tools/esignature/documents/pending-signatures";
import {
  EMPTY_DOCUMENT_STATS,
  parseDocumentStats,
  toDocumentRow,
} from "../../../src/tools/esignature/documents/records";
import {
  DocumentRowListView,
  DocumentRowView,
  DocumentsPageView,
  documentsRequest,
} from "../../../src/tools/esignature/documents/views";
import type { Props } from "./index.server";

import classes from "../../../src/tools/esignature/documents/team-documents.module.css";

type EnvelopeMetaCache = Record<string, { title: string; status: DocumentStatus }>;

// Stable initial values: `useSessionStorage` keeps its setter identity stable
// only while the initial value reference is stable, and the metadata cache
// effect below depends on that setter.
const EMPTY_ROW_SELECTION: RowSelectionState = {};
const EMPTY_ENVELOPE_META_CACHE: EnvelopeMetaCache = {};

export default function DocumentsPage(page: Props) {
  return (
    <AppFatePage {...page} record="documents">
      {(mode) => <DocumentsPageContent mode={mode} />}
    </AppFatePage>
  );
}

const DocumentsPageContent = ({ mode }: { mode: FatePageMode }) => {
  const team = useCurrentTeam();
  const canSend = hasPermission(team.currentTeamRole, "esignature.send");

  // Scoped by team so selections made in one team never leak into another.
  const [rowSelection, setRowSelection] = useSessionStorage<RowSelectionState>(
    `documents-bulk-selection-${team.id}`,
    EMPTY_ROW_SELECTION,
  );
  const [envelopeMetaCache, setEnvelopeMetaCache] = useSessionStorage<EnvelopeMetaCache>(
    `documents-bulk-selection-meta-${team.id}`,
    EMPTY_ENVELOPE_META_CACHE,
  );
  const [isBulkDeleteDialogOpen, setIsBulkDeleteDialogOpen] = useState(false);
  const [isBulkDownloadDialogOpen, setIsBulkDownloadDialogOpen] = useState(false);
  const [isBulkCancelDialogOpen, setIsBulkCancelDialogOpen] = useState(false);

  const selectedEnvelopeIds = useMemo(() => {
    return Object.keys(rowSelection).filter((id) => rowSelection[id]);
  }, [rowSelection]);

  const [findDocumentSearchParams, setFindDocumentSearchParams] = useDocumentsSearchParams();

  // The table keeps showing the last page while the next one loads, as it did with tRPC's placeholder data.
  const deferredQueryString = useDeferredValue(
    applyDocumentsSearchParams(new URLSearchParams(), findDocumentSearchParams).toString(),
  );

  const request = useMemo(
    () => documentsRequest(parseDocumentsSearchParams(new URLSearchParams(deferredQueryString))),
    [deferredQueryString],
  );

  const { documents: documentsPageRef } = usePageRequest(request, { mode });
  const refetch = useRefetch(request);

  const documentsPage = useView(DocumentsPageView, documentsPageRef);
  const [items = []] = useListView(DocumentRowListView, documentsPage?.rows);
  const rows = useViews(
    DocumentRowView,
    items.map(({ node }) => node),
  );

  const data = useMemo(
    () =>
      documentsPage
        ? {
            data: rows.map(toDocumentRow),
            count: documentsPage.count,
            currentPage: documentsPage.currentPage,
            perPage: documentsPage.perPage,
            totalPages: documentsPage.totalPages,
          }
        : undefined,
    [documentsPage, rows],
  );

  const stats = useMemo(
    () => (documentsPage ? parseDocumentStats(documentsPage.stats) : EMPTY_DOCUMENT_STATS),
    [documentsPage],
  );

  const leftSignatures = useMemo(
    () => (documentsPage ? parsePendingSignatures(documentsPage.leftSignatures) : []),
    [documentsPage],
  );

  useEffect(() => {
    setEnvelopeMetaCache((prev) => {
      const next: EnvelopeMetaCache = {};

      for (const id of Object.keys(prev)) {
        if (rowSelection[id]) {
          next[id] = prev[id];
        }
      }

      for (const document of data?.data ?? []) {
        if (rowSelection[document.envelopeId]) {
          next[document.envelopeId] = {
            title: document.title,
            status: document.status,
          };
        }
      }

      return next;
    });
  }, [data?.data, rowSelection, setEnvelopeMetaCache]);

  const selectedEnvelopesForDownload = useMemo(() => {
    return selectedEnvelopeIds
      .map((id): EnvelopeBulkDownloadItem | null => {
        const meta = envelopeMetaCache[id];

        if (!meta) {
          return null;
        }

        return {
          id,
          title: meta.title,
          status: meta.status,
        };
      })
      .filter((item): item is EnvelopeBulkDownloadItem => item !== null);
  }, [selectedEnvelopeIds, envelopeMetaCache]);

  const hasActiveFilters = useMemo(() => {
    return Boolean(
      (findDocumentSearchParams.status &&
        findDocumentSearchParams.status !== ExtendedDocumentStatus.ALL) ||
      findDocumentSearchParams.senderIds?.length ||
      findDocumentSearchParams.period,
    );
  }, [findDocumentSearchParams]);

  const onResetFilters = () => {
    void setFindDocumentSearchParams({
      status: null,
      senderIds: null,
      period: null,
      page: null,
    });
  };

  return (
    <EnvelopeScreenRefreshProvider refresh={refetch}>
      <EnvelopeDropZoneWrapper type={EnvelopeType.DOCUMENT} isDisabled={!canSend}>
        <div className={classes.page}>
          <Group gap={0} wrap="nowrap">
            <Avatar className={classes.teamAvatar}>
              {team.avatarImageId && <AvatarImage src={formatAvatarUrl(team.avatarImageId)} />}
              <AvatarFallback className={classes.teamAvatarFallback}>
                {team.name.slice(0, 1)}
              </AvatarFallback>
            </Avatar>

            <h1 className={classes.heading}>Documents</h1>

            {canSend && (
              <Box ml="auto">
                <EnvelopeUploadButton type={EnvelopeType.DOCUMENT} />
              </Box>
            )}
          </Group>

          <div className={classes.filters}>
            <div className={classes.search}>
              <DocumentSearch />
            </div>

            <DocumentsTableStatusFilter stats={stats} />

            <DocumentsTableSenderFilter />

            <DocumentsTablePeriodFilter />

            {hasActiveFilters && (
              <Button variant="ghost" className={classes.resetButton} onClick={onResetFilters}>
                Reset
                <XIcon size={24} className={classes.resetIcon} />
              </Button>
            )}
          </div>

          <LeftSignersNotice signatures={leftSignatures} />

          <Box mt="xl">
            <div>
              {data && data.count === 0 ? (
                <DocumentsTableEmptyState
                  status={findDocumentSearchParams.status ?? ExtendedDocumentStatus.ALL}
                />
              ) : (
                <DocumentsTable
                  data={data}
                  isLoadingError={!documentsPage}
                  enableSelection
                  rowSelection={rowSelection}
                  onRowSelectionChange={setRowSelection}
                />
              )}
            </div>
          </Box>

          <EnvelopesTableBulkActionBar
            selectedCount={selectedEnvelopeIds.length}
            onDownloadClick={() => setIsBulkDownloadDialogOpen(true)}
            onDeleteClick={canSend ? () => setIsBulkDeleteDialogOpen(true) : undefined}
            onCancelClick={canSend ? () => setIsBulkCancelDialogOpen(true) : undefined}
            onClearSelection={() => setRowSelection({})}
          />

          <EnvelopesBulkDownloadDialog
            envelopes={selectedEnvelopesForDownload}
            open={isBulkDownloadDialogOpen}
            onOpenChange={setIsBulkDownloadDialogOpen}
            onSuccess={(successfulEnvelopeIds) => {
              setRowSelection((prev) => {
                const next = { ...prev };
                for (const id of successfulEnvelopeIds) {
                  delete next[id];
                }
                return next;
              });
            }}
          />

          <EnvelopesBulkDeleteDialog
            envelopeIds={selectedEnvelopeIds}
            envelopeType={EnvelopeType.DOCUMENT}
            open={isBulkDeleteDialogOpen}
            onOpenChange={setIsBulkDeleteDialogOpen}
            onSuccess={() => setRowSelection({})}
          />

          <EnvelopesBulkCancelDialog
            envelopeIds={selectedEnvelopeIds}
            open={isBulkCancelDialogOpen}
            onOpenChange={setIsBulkCancelDialogOpen}
            onSuccess={() => setRowSelection({})}
          />
        </div>
      </EnvelopeDropZoneWrapper>
    </EnvelopeScreenRefreshProvider>
  );
};
