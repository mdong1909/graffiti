import { EnvelopeType } from '@graffiti/db/enums';
import type { DocumentStatus } from '@graffiti/db/enums';
import { ExtendedDocumentStatus } from '@graffiti/db/extended-document-status';
import { useSessionStorage } from '@graffiti/lib/client-only/hooks/use-session-storage';
import { SKIP_QUERY_BATCH_META } from '@graffiti/lib/constants/trpc';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { trpc } from '@graffiti/trpc/react';
import type { TFindDocumentsInternalResponse } from '@graffiti/trpc/server/document-router/find-documents-internal.types';
import { Avatar, AvatarFallback, AvatarImage } from '@graffiti/ui/primitives/avatar';
import { Button } from '@graffiti/ui/primitives/button';
import type { RowSelectionState } from '@graffiti/ui/primitives/data-table';
import { XIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { EnvelopesBulkCancelDialog } from '../../../../../src/components/dialogs/envelopes-bulk-cancel-dialog';
import { EnvelopesBulkDeleteDialog } from '../../../../../src/components/dialogs/envelopes-bulk-delete-dialog';
import { EnvelopesBulkDownloadDialog } from '../../../../../src/components/dialogs/envelopes-bulk-download-dialog';
import type { EnvelopeBulkDownloadItem } from '../../../../../src/components/dialogs/envelopes-bulk-download-dialog';
import { DocumentSearch } from '../../../../../src/components/general/document/document-search';
import { EnvelopeDropZoneWrapper } from '../../../../../src/components/general/envelope/envelope-drop-zone-wrapper';
import { EnvelopeUploadButton } from '../../../../../src/components/general/envelope/envelope-upload-button';
import { DocumentsTable } from '../../../../../src/components/tables/documents-table';
import { DocumentsTableEmptyState } from '../../../../../src/components/tables/documents-table-empty-state';
import { DocumentsTablePeriodFilter } from '../../../../../src/components/tables/documents-table-period-filter';
import { DocumentsTableSenderFilter } from '../../../../../src/components/tables/documents-table-sender-filter';
import { DocumentsTableStatusFilter } from '../../../../../src/components/tables/documents-table-status-filter';
import { EnvelopesTableBulkActionBar } from '../../../../../src/components/tables/envelopes-table-bulk-action-bar';
import { useCurrentTeam } from '../../../../../src/providers/team';
import { useDocumentsSearchParams } from '../../../../../src/utils/documents-search-params';

type EnvelopeMetaCache = Record<string, { title: string; status: DocumentStatus }>;

// Stable initial values: `useSessionStorage` keeps its setter identity stable
// only while the initial value reference is stable, and the metadata cache
// effect below depends on that setter.
const EMPTY_ROW_SELECTION: RowSelectionState = {};
const EMPTY_ENVELOPE_META_CACHE: EnvelopeMetaCache = {};

export default function DocumentsPage() {
  const team = useCurrentTeam();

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

  const [stats, setStats] = useState<TFindDocumentsInternalResponse['stats']>({
    [ExtendedDocumentStatus.DRAFT]: 0,
    [ExtendedDocumentStatus.PENDING]: 0,
    [ExtendedDocumentStatus.COMPLETED]: 0,
    [ExtendedDocumentStatus.REJECTED]: 0,
    [ExtendedDocumentStatus.CANCELLED]: 0,
    [ExtendedDocumentStatus.EXPIRED]: 0,
    [ExtendedDocumentStatus.INBOX]: 0,
    [ExtendedDocumentStatus.ALL]: 0,
  });

  const [findDocumentSearchParams, setFindDocumentSearchParams] = useDocumentsSearchParams();

  const { data, isLoading, isLoadingError } = trpc.document.findDocumentsInternal.useQuery(
    {
      status: findDocumentSearchParams.status ?? undefined,
      period: findDocumentSearchParams.period ?? undefined,
      senderIds: findDocumentSearchParams.senderIds ?? undefined,
      page: findDocumentSearchParams.page ?? undefined,
      perPage: findDocumentSearchParams.perPage ?? undefined,
      query: findDocumentSearchParams.query ?? undefined,
    },
    {
      placeholderData: (previousData) => previousData,
      ...SKIP_QUERY_BATCH_META,
    },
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
      (findDocumentSearchParams.status && findDocumentSearchParams.status !== ExtendedDocumentStatus.ALL) ||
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

  useEffect(() => {
    if (data?.stats) {
      setStats(data.stats);
    }
  }, [data?.stats]);

  return (
    <EnvelopeDropZoneWrapper type={EnvelopeType.DOCUMENT}>
      <div className="mx-auto w-full max-w-screen-xl px-4 md:px-8">
        <div className="flex flex-row items-center">
          <Avatar className="mr-3 h-12 w-12 border-2 border-white border-solid dark:border-border">
            {team.avatarImageId && <AvatarImage src={formatAvatarUrl(team.avatarImageId)} />}
            <AvatarFallback className="text-muted-foreground text-xs">{team.name.slice(0, 1)}</AvatarFallback>
          </Avatar>

          <h1 className="font-semibold text-2xl leading-tight tracking-tight md:text-3xl">Documents</h1>

          <div className="ml-auto">
            <EnvelopeUploadButton type={EnvelopeType.DOCUMENT} />
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-2 gap-y-4">
          <div className="w-56">
            <DocumentSearch />
          </div>

          <DocumentsTableStatusFilter stats={stats} />

          {team && <DocumentsTableSenderFilter teamUrl={team.url} />}

          <DocumentsTablePeriodFilter />

          {hasActiveFilters && (
            <Button variant="ghost" className="px-2 text-muted-foreground lg:px-3" onClick={onResetFilters}>
              Reset
              <XIcon className="ml-1 h-4 w-4" />
            </Button>
          )}
        </div>

        <div className="mt-8">
          <div>
            {data && data.count === 0 ? (
              <DocumentsTableEmptyState status={findDocumentSearchParams.status ?? ExtendedDocumentStatus.ALL} />
            ) : (
              <DocumentsTable
                data={data}
                isLoading={isLoading}
                isLoadingError={isLoadingError}
                enableSelection
                rowSelection={rowSelection}
                onRowSelectionChange={setRowSelection}
              />
            )}
          </div>
        </div>

        <EnvelopesTableBulkActionBar
          selectedCount={selectedEnvelopeIds.length}
          onDownloadClick={() => setIsBulkDownloadDialogOpen(true)}
          onDeleteClick={() => setIsBulkDeleteDialogOpen(true)}
          onCancelClick={() => setIsBulkCancelDialogOpen(true)}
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
  );
}
