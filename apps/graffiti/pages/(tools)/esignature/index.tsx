import { useSessionStorage } from "@graffiti/client/hooks/use-session-storage.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import { Stack, VisuallyHidden } from "@mantine/core";
import { useDeferredValue, useEffect, useState } from "react";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { useSession } from "~/client/auth/session";
import type { RowSelectionState } from "~/client/ui/data-table";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { useCurrentTeam } from "../../../src/client/team/team-provider";
import type { DocumentAction } from "../../../src/tools/esignature/documents/document-actions";
import { getDocumentActions } from "../../../src/tools/esignature/documents/document-actions";
import { EnvelopeDeleteDialog } from "../../../src/tools/esignature/documents/envelope-delete-dialog";
import { EnvelopeScreenRefreshProvider } from "../../../src/tools/esignature/documents/envelope-screen-refresh";
import { LeftSignersNotice } from "../../../src/tools/esignature/documents/left-signers-notice";
import { DocumentsFilters } from "../../../src/tools/esignature/documents/list/documents-filters";
import {
  applyDocumentsSearchParams,
  parseDocumentsSearchParams,
  useDocumentsSearchParams,
} from "../../../src/tools/esignature/documents/list/documents-search-params";
import { DocumentsTable } from "../../../src/tools/esignature/documents/list/documents-table";
import { EnvelopePageDropZone } from "../../../src/tools/esignature/documents/list/envelope-page-drop-zone";
import { EnvelopeUploadButton } from "../../../src/tools/esignature/documents/list/envelope-upload-button";
import { EnvelopesBulkCancelDialog } from "../../../src/tools/esignature/documents/list/envelopes-bulk-cancel-dialog";
import { EnvelopesBulkDeleteDialog } from "../../../src/tools/esignature/documents/list/envelopes-bulk-delete-dialog";
import { EnvelopesBulkDownloadDialog } from "../../../src/tools/esignature/documents/list/envelopes-bulk-download-dialog";
import type { EnvelopeBulkDownloadItem } from "../../../src/tools/esignature/documents/list/envelopes-bulk-download-dialog";
import { EnvelopesTableBulkActionBar } from "../../../src/tools/esignature/documents/list/envelopes-table-bulk-action-bar";
import { useEnvelopeUpload } from "../../../src/tools/esignature/documents/list/use-envelope-upload";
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
  const { user } = useSession();
  const team = useCurrentTeam();
  const canSend = hasPermission(team.currentTeamRole, "esignature.send");
  const upload = useEnvelopeUpload(EnvelopeType.DOCUMENT);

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
  const [isHideDialogOpen, setIsHideDialogOpen] = useState(false);

  const selectedEnvelopeIds = Object.keys(rowSelection).filter((id) => rowSelection[id]);

  const [findDocumentSearchParams] = useDocumentsSearchParams();

  // The table keeps showing the last page while the next one loads, as it did with tRPC's placeholder data.
  const deferredQueryString = useDeferredValue(
    applyDocumentsSearchParams(new URLSearchParams(), findDocumentSearchParams).toString(),
  );

  const request = documentsRequest(
    parseDocumentsSearchParams(new URLSearchParams(deferredQueryString)),
  );

  const { documents: documentsPageRef } = usePageRequest(request, { mode });
  const refetch = useRefetch(request);

  const documentsPage = useView(DocumentsPageView, documentsPageRef);
  const [items = []] = useListView(DocumentRowListView, documentsPage?.rows);
  const rows = useViews(
    DocumentRowView,
    items.map(({ node }) => node),
  );

  const data = documentsPage
    ? {
        data: rows.map(toDocumentRow),
        count: documentsPage.count,
        currentPage: documentsPage.currentPage,
        perPage: documentsPage.perPage,
      }
    : undefined;

  const stats = documentsPage ? parseDocumentStats(documentsPage.stats) : EMPTY_DOCUMENT_STATS;

  const leftSignatures = documentsPage ? parsePendingSignatures(documentsPage.leftSignatures) : [];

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

  const selectedEnvelopes = selectedEnvelopeIds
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

  const canAnySelected = (action: DocumentAction) =>
    selectedEnvelopes.some(({ status }) => isOffered(status, action, canSend));

  // Another estate's document has no page here to hide it from, only its signing link. This estate's documents
  // are in everyone's list, so they can't be hidden.
  const hideable =
    selectedEnvelopeIds.length === 1
      ? data?.data.find(
          (row) =>
            row.envelopeId === selectedEnvelopeIds[0] &&
            row.team.id !== team.id &&
            row.user.id !== user.id &&
            row.recipients.some(({ email }) => email === user.email),
        )
      : undefined;

  return (
    <EnvelopeScreenRefreshProvider refresh={refetch}>
      {canSend && <EnvelopePageDropZone upload={upload} />}
      <div className={classes.page}>
        <Stack gap="lg">
          <VisuallyHidden component="h1">Documents</VisuallyHidden>

          <div className={classes.toolbar}>
            <DocumentsFilters stats={stats} />

            {canSend && <EnvelopeUploadButton type={EnvelopeType.DOCUMENT} upload={upload} />}
          </div>

          <LeftSignersNotice signatures={leftSignatures} />

          <DocumentsTable
            data={data}
            status={findDocumentSearchParams.status ?? ExtendedDocumentStatus.ALL}
            selectedIds={selectedEnvelopeIds}
            onSelectedChange={(ids) =>
              setRowSelection(Object.fromEntries(ids.map((id) => [id, true])))
            }
            selectionBar={
              <EnvelopesTableBulkActionBar
                selectedCount={selectedEnvelopeIds.length}
                onDownloadClick={
                  canAnySelected("download") ? () => setIsBulkDownloadDialogOpen(true) : undefined
                }
                onDeleteClick={
                  canAnySelected("delete") ? () => setIsBulkDeleteDialogOpen(true) : undefined
                }
                onCancelClick={
                  canAnySelected("cancel") && !hideable
                    ? () => setIsBulkCancelDialogOpen(true)
                    : undefined
                }
                onHideClick={hideable ? () => setIsHideDialogOpen(true) : undefined}
                onClearSelection={() => setRowSelection({})}
              />
            }
          />
        </Stack>

        <EnvelopesBulkDownloadDialog
          envelopes={selectedEnvelopes.filter(({ status }) =>
            isOffered(status, "download", canSend),
          )}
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

        {hideable && (
          <EnvelopeDeleteDialog
            id={hideable.envelopeId}
            type={EnvelopeType.DOCUMENT}
            title={hideable.title}
            canManageDocument={false}
            open={isHideDialogOpen}
            onOpenChange={setIsHideDialogOpen}
            onDelete={async () => {
              await refetch();
              setIsHideDialogOpen(false);
              setRowSelection({});
            }}
          />
        )}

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
    </EnvelopeScreenRefreshProvider>
  );
};

const isOffered = (status: DocumentStatus, action: DocumentAction, canManage: boolean) =>
  getDocumentActions({ status, canManage }).includes(action);
