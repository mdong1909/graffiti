import { useDebouncedValue } from '@graffiti/lib/client-only/hooks/use-debounced-value';
import { extractInitials } from '@graffiti/lib/utils/recipient-formatter';
import { trpc } from '@graffiti/trpc/react';
import { Avatar, AvatarFallback } from '@graffiti/ui/primitives/avatar';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import { Input } from '@graffiti/ui/primitives/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@graffiti/ui/primitives/tooltip';
import { Link } from '@void/react';
import { Loader } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { useSearchParams } from '~/client/use-search-params';
import { useUpdateSearchParams } from '~/client/use-update-search-params';

import { formatDate } from '@graffiti/lib/utils/format-date';
import { DocumentStatus } from '~/components/general/document/document-status';
import { SettingsHeader } from '~/components/general/settings-header';

export default function AdminDocumentsPage() {
  const [searchParams] = useSearchParams();

  const updateSearchParams = useUpdateSearchParams();

  const [term, setTerm] = useState(() => searchParams.get('term') ?? '');
  const debouncedTerm = useDebouncedValue(term, 500);

  const page = searchParams.get('page') ? Number(searchParams.get('page')) : undefined;
  const perPage = searchParams.get('perPage') ? Number(searchParams.get('perPage')) : undefined;

  const urlTerm = searchParams.get('term') ?? '';

  useEffect(() => {
    setTerm(urlTerm);
  }, [urlTerm]);

  const { data: findDocumentsData, isPending: isFindDocumentsLoading } = trpc.admin.document.find.useQuery(
    {
      query: debouncedTerm,
      page: page || 1,
      perPage: perPage || 20,
    },
    {
      placeholderData: (previousData) => previousData,
    },
  );

  const results = findDocumentsData ?? {
    data: [],
    perPage: 20,
    currentPage: 1,
    totalPages: 1,
  };

  const columns = useMemo(() => {
    return [
      {
        header: 'Created',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        header: 'Title',
        accessorKey: 'title',
        cell: ({ row }) => {
          return (
            <Link
              href={`/admin/documents/${row.original.envelopeId}`}
              className="block max-w-[5rem] truncate font-medium hover:underline md:max-w-[10rem]"
            >
              {row.original.title}
            </Link>
          );
        },
      },
      {
        header: 'Status',
        accessorKey: 'status',
        cell: ({ row }) => <DocumentStatus status={row.original.status} />,
      },
      {
        header: 'Owner',
        accessorKey: 'owner',
        cell: ({ row }) => {
          const avatarFallbackText = row.original.user.name
            ? extractInitials(row.original.user.name)
            : row.original.user.email.slice(0, 1).toUpperCase();

          return (
            <Tooltip delayDuration={200}>
              <TooltipTrigger>
                <Link href={`/admin/users/${row.original.user.id}`}>
                  <Avatar className="h-12 w-12 border-2 border-white border-solid dark:border-border">
                    <AvatarFallback className="text-muted-foreground text-xs">{avatarFallbackText}</AvatarFallback>
                  </Avatar>
                </Link>
              </TooltipTrigger>

              <TooltipContent className="flex max-w-xs items-center gap-2">
                <Avatar className="h-12 w-12 border-2 border-white border-solid dark:border-border">
                  <AvatarFallback className="text-muted-foreground text-xs">{avatarFallbackText}</AvatarFallback>
                </Avatar>

                <div className="flex flex-col text-muted-foreground text-sm">
                  <span>{row.original.user.name}</span>
                  <span>{row.original.user.email}</span>
                </div>
              </TooltipContent>
            </Tooltip>
          );
        },
      },
      {
        header: 'Last updated',
        accessorKey: 'updatedAt',
        cell: ({ row }) => formatDate(row.original.updatedAt),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)['data'][number]>>;
  }, []);

  const onPaginationChange = (newPage: number, newPerPage: number) => {
    updateSearchParams({
      page: newPage,
      perPage: newPerPage,
    });
  };

  return (
    <div>
      <SettingsHeader hideDivider title="Manage documents" subtitle="Search and manage all documents" />

      <div className="mt-4">
        <div>
          <Input
            type="search"
            placeholder="Search by document title, recipient:123, team:123 or user:123"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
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

            {isFindDocumentsLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/50">
                <Loader className="h-8 w-8 animate-spin text-gray-500" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
