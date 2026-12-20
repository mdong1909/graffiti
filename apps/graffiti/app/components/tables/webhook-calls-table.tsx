import { WebhookCallStatus, WebhookTriggerEvents } from '@graffiti/db/enums';
import { useIsMounted } from '@graffiti/lib/client-only/hooks/use-is-mounted';
import { ZUrlSearchParamsSchema } from '@graffiti/lib/types/search-params';
import { toFriendlyWebhookEventName } from '@graffiti/lib/universal/webhook/to-friendly-webhook-event-name';
import { trpc } from '@graffiti/trpc/react';
import { Badge } from '@graffiti/ui/primitives/badge';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import { Input } from '@graffiti/ui/primitives/input';
import { MultiSelectCombobox } from '@graffiti/ui/primitives/multi-select-combobox';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { TableCell } from '@graffiti/ui/primitives/table';
import { Tabs, TabsList, TabsTrigger } from '@graffiti/ui/primitives/tabs';
import { Link, useRouter } from '@void/react';
import { CheckCircle2Icon, ChevronRightIcon, XCircleIcon } from 'lucide-react';
import { debounce, parseAsString, useQueryState } from 'nuqs';
import { useMemo } from 'react';
import { z } from 'zod';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

import { formatDate } from '@graffiti/lib/utils/format-date';
import { WebhookLogsSheet } from '~/components/general/webhook-logs-sheet';

const WebhookSearchParamsSchema = ZUrlSearchParamsSchema.extend({
  status: z.nativeEnum(WebhookCallStatus).optional(),
  events: z.preprocess(
    (value) => (typeof value === 'string' && value.length > 0 ? value.split(',') : []),
    z.array(z.nativeEnum(WebhookTriggerEvents)).optional(),
  ),
});

export type WebhookCallsTableProps = {
  webhookId: string;
  /**
   * The filter lists version 1 events, so it is hidden for a version 2 webhook.
   */
  hasEventFilter?: boolean;
};

export const WebhookCallsTable = ({ webhookId, hasEventFilter = true }: WebhookCallsTableProps) => {
  const pathname = useRouter().path;
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const [searchQuery, setSearchQuery] = useQueryState(
    'query',
    parseAsString.withDefault('').withOptions({ shallow: false, limitUrlUpdates: debounce(500) }),
  );

  const parsedSearchParams = WebhookSearchParamsSchema.parse(Object.fromEntries(searchParams ?? []));

  const {
    data,
    isLoading: isLogsLoading,
    isLoadingError: isLogsLoadingError,
  } = trpc.webhook.calls.find.useQuery(
    {
      webhookId,
      page: parsedSearchParams.page,
      perPage: parsedSearchParams.perPage,
      status: parsedSearchParams.status,
      events: parsedSearchParams.events,
      query: parsedSearchParams.query,
    },
    {
      placeholderData: (previousData) => previousData,
    },
  );

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = data ?? {
    data: [],
    perPage: 10,
    currentPage: 1,
    totalPages: 1,
  };

  const columns = useMemo(() => {
    return [
      {
        header: 'Status',
        accessorKey: 'status',

        cell: ({ row }) => (
          <Badge variant={row.original.status === 'SUCCESS' ? 'default' : 'destructive'}>
            {row.original.status === 'SUCCESS' ? (
              <CheckCircle2Icon className="mr-2 h-4 w-4" />
            ) : (
              <XCircleIcon className="mr-2 h-4 w-4" />
            )}
            {row.original.responseCode}
          </Badge>
        ),
      },
      {
        header: 'Event',
        accessorKey: 'event',
        cell: ({ row }) => (
          <div>
            <p className="font-semibold text-foreground text-sm">
              {row.original.event ? toFriendlyWebhookEventName(row.original.event) : row.original.eventType}
            </p>
            <p className="text-muted-foreground text-xs">{row.original.id}</p>
          </div>
        ),
      },
      {
        header: 'Sent',
        accessorKey: 'createdAt',
        cell: ({ row }) => (
          <div className="flex items-center justify-between gap-2">
            <p>
              {formatDate(row.original.createdAt, {
                timeStyle: 'short',
                dateStyle: 'short',
              })}
            </p>

            <div className="opacity-0 transition-opacity group-hover:opacity-100 data-state-selected:block">
              <ChevronRightIcon className="h-4 w-4" />
            </div>
          </div>
        ),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)['data'][number]>>;
  }, []);

  const getTabHref = (value: string) => {
    const params = new URLSearchParams(searchParams);

    params.set('status', value);

    if (value === '') {
      params.delete('status');
    }

    if (params.has('page')) {
      params.delete('page');
    }

    let path = pathname;

    if (params.toString()) {
      path += `?${params.toString()}`;
    }

    return path;
  };

  return (
    <>
      <div>
        <div className="mb-4 flex flex-row items-center justify-between gap-x-4">
          <Input
            value={searchQuery}
            onChange={(e) => void setSearchQuery(e.target.value || null)}
            placeholder="Search by ID"
          />

          {hasEventFilter && <WebhookEventCombobox />}

          <Tabs value={parsedSearchParams.status || ''} className="flex-shrink-0">
            <TabsList>
              <TabsTrigger className="min-w-[60px] hover:text-foreground" value="" asChild>
                <Link href={getTabHref('')}>All</Link>
              </TabsTrigger>
              <TabsTrigger className="min-w-[60px] hover:text-foreground" value="SUCCESS" asChild>
                <Link href={getTabHref(WebhookCallStatus.SUCCESS)}>Success</Link>
              </TabsTrigger>
              <TabsTrigger className="min-w-[60px] hover:text-foreground" value="FAILED" asChild>
                <Link href={getTabHref(WebhookCallStatus.FAILED)}>Failed</Link>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <DataTable
          columns={columns}
          data={results.data}
          perPage={results.perPage}
          currentPage={results.currentPage}
          totalPages={results.totalPages}
          onPaginationChange={onPaginationChange}
          onRowClick={(row) =>
            WebhookLogsSheet.call({
              webhookCall: row,
            })
          }
          rowClassName="cursor-pointer group"
          error={{
            enable: isLogsLoadingError,
          }}
          skeleton={{
            enable: isLogsLoading,
            rows: 3,
            component: (
              <>
                <TableCell>
                  <Skeleton className="h-4 w-12 rounded-full" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-12 rounded-full" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-12 rounded-full" />
                </TableCell>
              </>
            ),
          }}
        >
          {(table) =>
            results.totalPages > 1 && <DataTablePagination additionalInformation="VisibleCount" table={table} />
          }
        </DataTable>
      </div>

      <WebhookLogsSheet.Root />
    </>
  );
};

const WebhookEventCombobox = () => {
  const router = useRouter();
  const pathname = router.path;
  const [searchParams] = useSearchParams();

  const isMounted = useIsMounted();

  const events = (searchParams?.get('events') ?? '').split(',').filter((value) => value !== '');

  const comboBoxOptions = Object.values(WebhookTriggerEvents).map((event) => ({
    label: toFriendlyWebhookEventName(event),
    value: event,
  }));

  const onChange = (newEvents: Array<string>) => {
    if (!pathname) {
      return;
    }

    const params = new URLSearchParams(searchParams?.toString());

    params.set('events', newEvents.join(','));

    if (newEvents.length === 0) {
      params.delete('events');
    }

    void router.visit(`${pathname}?${params.toString()}`, { preserveScroll: true });
  };

  return (
    <MultiSelectCombobox
      emptySelectionPlaceholder={
        <p className="font-normal text-muted-foreground">
          <span className="text-muted-foreground/70">Events:</span> All
        </p>
      }
      enableClearAllButton={true}
      inputPlaceholder="Search"
      loading={!isMounted}
      options={comboBoxOptions}
      selectedValues={events}
      onChange={onChange}
    />
  );
};
