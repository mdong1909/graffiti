import { trpc } from '@graffiti/trpc/react';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Link } from '@void/react';
import { AlertTriangleIcon, Loader } from 'lucide-react';
import { DateTime } from 'luxon';
import { useMemo } from 'react';

import { useSearchParams } from '~/client/use-search-params';
import { useUpdateSearchParams } from '~/client/use-update-search-params';

import { formatDate } from '@graffiti/lib/utils/format-date';
import { SettingsHeader } from '~/components/general/settings-header';

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

export default function AdminUnsealedDocumentsPage() {
  const { toast } = useToast();

  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const page = searchParams.get('page') ? Number(searchParams.get('page')) : undefined;
  const perPage = searchParams.get('perPage') ? Number(searchParams.get('perPage')) : undefined;

  const {
    data: findUnsealedData,
    isPending: isLoading,
    refetch,
  } = trpc.admin.document.findUnsealed.useQuery(
    {
      page: page || 1,
      perPage: perPage || 20,
    },
    {
      placeholderData: (previousData) => previousData,
    },
  );

  const { mutateAsync: resealDocument, isPending: isResealing } = trpc.admin.document.reseal.useMutation({
    onSuccess: () => {
      toast({ title: 'Seal job triggered', variant: 'default' });
      void refetch();
    },
    onError: () => {
      toast({ title: 'Failed to trigger seal', variant: 'destructive' });
    },
  });

  const results = findUnsealedData ?? {
    data: [],
    perPage: 20,
    currentPage: 1,
    totalPages: 1,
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
              onClick={() => void resealDocument({ id: row.original.id })}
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
          perPage={results.perPage ?? 20}
          currentPage={results.currentPage ?? 1}
          totalPages={results.totalPages ?? 1}
          onPaginationChange={onPaginationChange}
        >
          {(table) => <DataTablePagination additionalInformation="VisibleCount" table={table} />}
        </DataTable>

        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/50">
            <Loader className="h-8 w-8 animate-spin text-gray-500" />
          </div>
        )}
      </div>
    </div>
  );
}
