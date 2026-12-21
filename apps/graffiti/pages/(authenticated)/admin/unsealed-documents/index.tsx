import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Link } from '@void/react';
import { AlertTriangleIcon } from 'lucide-react';
import { DateTime } from 'luxon';
import { useMemo, useState } from 'react';
import { useFateClient, useListView, useRefetch, useView, useViews } from 'react-fate';
import { usePageRequest } from 'void-fate/react';
import type { FatePageMode } from 'void-fate/react';

import {
  AdminResultView,
  AdminUnsealedDocumentListView,
  AdminUnsealedDocumentsPageView,
  AdminUnsealedDocumentView,
  adminUnsealedDocumentsRequest,
} from '~/client/admin/documents-views';
import { AppFatePage } from '~/client/fate/app-fate-page';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useSearchParams } from '~/client/use-search-params';
import { useUpdateSearchParams } from '~/client/use-update-search-params';
import { parseAdminDocumentsSearchParams } from '~/shared/admin-documents-search-params';

import { formatDate } from '@graffiti/lib/utils/format-date';
import { SettingsHeader } from '~/components/general/settings-header';

import type { Props } from './index.server';

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

export default function AdminUnsealedDocumentsPage(page: Props) {
  return (
    <AppFatePage {...page} record="admin-unsealed-documents">
      {(mode) => <AdminUnsealedDocumentsPageContent mode={mode} />}
    </AppFatePage>
  );
}

const AdminUnsealedDocumentsPageContent = ({ mode }: { mode: FatePageMode }) => {
  const { toast } = useToast();
  const fate = useFateClient();

  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const [isResealing, setIsResealing] = useState(false);

  const request = adminUnsealedDocumentsRequest(parseAdminDocumentsSearchParams(searchParams));

  const { adminUnsealedDocuments: documentsPageRef } = usePageRequest(request, { mode });
  const refetch = useRefetch(request);

  const documentsPage = useView(AdminUnsealedDocumentsPageView, documentsPageRef);
  const [items = []] = useListView(AdminUnsealedDocumentListView, documentsPage?.documents);
  const documents = useViews(
    AdminUnsealedDocumentView,
    items.map(({ node }) => node),
  );

  const resealDocument = async (id: string) => {
    setIsResealing(true);

    try {
      await unwrapMutation(
        fate.mutations.adminDocument.reseal({
          input: {
            id,
          },
          view: AdminResultView,
        }),
      );

      toast({ title: 'Seal job triggered', variant: 'default' });

      void refetch();
    } catch {
      toast({ title: 'Failed to trigger seal', variant: 'destructive' });
    } finally {
      setIsResealing(false);
    }
  };

  const results = {
    data: [...documents],
    perPage: documentsPage?.perPage ?? 20,
    currentPage: documentsPage?.currentPage ?? 1,
    totalPages: documentsPage?.totalPages ?? 1,
  };

  const columns = useMemo(() => {
    return [
      {
        header: 'Title',
        accessorKey: 'title',
        cell: ({ row }) => {
          return (
            <Link
              href={`/admin/documents/${row.original.id}`}
              className="block max-w-[10rem] truncate font-medium hover:underline md:max-w-[15rem]"
            >
              {row.original.title}
            </Link>
          );
        },
      },
      {
        header: 'Owner',
        accessorKey: 'ownerEmail',
        cell: ({ row }) => (
          <div className="text-muted-foreground text-sm">
            <div>{row.original.ownerName}</div>
            <div>{row.original.ownerEmail}</div>
          </div>
        ),
      },
      {
        header: 'Last Signed',
        accessorKey: 'lastSignedAt',
        cell: ({ row }) => {
          if (!row.original.lastSignedAt) {
            return <span className="text-muted-foreground">-</span>;
          }

          return formatDate(row.original.lastSignedAt, {
            dateStyle: 'medium',
            timeStyle: 'short',
          });
        },
      },
      {
        header: 'Stuck For',
        accessorKey: 'stuckDuration',
        cell: ({ row }) => {
          if (!row.original.lastSignedAt) {
            return <span className="text-muted-foreground">-</span>;
          }

          const signedAt = DateTime.fromJSDate(new Date(row.original.lastSignedAt));
          const stuckMs = Date.now() - signedAt.toMillis();
          const isOld = stuckMs > SIX_HOURS_MS;
          const label = signedAt.toRelative() ?? '';

          return <Badge variant={isOld ? 'destructive' : 'warning'}>{label}</Badge>;
        },
      },
      {
        header: 'Created',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        header: 'Actions',
        accessorKey: 'actions',
        cell: ({ row }) => {
          return (
            <Button
              variant="outline"
              size="sm"
              disabled={isResealing}
              onClick={() => void resealDocument(row.original.id)}
            >
              Reseal
            </Button>
          );
        },
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)['data'][number]>>;
  }, [isResealing]);

  const onPaginationChange = (newPage: number, newPerPage: number) => {
    updateSearchParams({
      page: newPage,
      perPage: newPerPage,
    });
  };

  return (
    <div>
      <SettingsHeader
        hideDivider
        title={
          <span className="flex items-center gap-2">
            <AlertTriangleIcon className="h-5 w-5 text-destructive" />
            Unsealed Documents
          </span>
        }
        subtitle="Documents where all recipients have signed but the document has not been sealed. Documents stuck for more than 6 hours are no longer retried by the sweep job."
      />

      <div className="relative mt-4">
        <DataTable
          columns={columns}
          data={results.data}
          perPage={results.perPage}
          currentPage={results.currentPage}
          totalPages={results.totalPages}
          onPaginationChange={onPaginationChange}
        >
          {(table) => <DataTablePagination additionalInformation="VisibleCount" table={table} />}
        </DataTable>
      </div>
    </div>
  );
};
