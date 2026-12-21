import { useDebouncedValue } from '@graffiti/lib/client-only/hooks/use-debounced-value';
import { ADMIN_TAG_TYPE_MAP } from '@graffiti/lib/constants/admin-tags-translations';
import { ZAdminTagTypeSchema } from '@graffiti/lib/types/admin-tags';
import type { TAdminTagType } from '@graffiti/lib/types/admin-tags';
import { ZAdminTagSourceSchema, ZAdminTagSubjectTypeSchema } from '@graffiti/lib/types/admin/tags';
import type { TAdminTagOrderByColumn } from '@graffiti/lib/types/admin/tags';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@graffiti/ui/primitives/dropdown-menu';
import { Input } from '@graffiti/ui/primitives/input';
import { Link } from '@void/react';
import {
  Building2Icon,
  ChevronDownIcon,
  ChevronsUpDownIcon,
  ChevronUpIcon,
  LoaderIcon,
  MoreHorizontalIcon,
  PencilIcon,
  TagIcon,
  TargetIcon,
  Trash2Icon,
  UserCogIcon,
  UserIcon,
} from 'lucide-react';
import { DateTime } from 'luxon';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useListView, useRefetch, useView, useViews } from 'react-fate';
import { usePageRequest } from 'void-fate/react';

import { formatDate } from '@graffiti/lib/utils/format-date';
import { AdminTagListView, AdminTagsPageView, AdminTagView, adminTagsRequest } from '~/client/admin/rules-views';
import {
  ADMIN_TAGS_URL_FILTERS,
  DEFAULT_ADMIN_TAGS_ORDER_BY_COLUMN,
  DEFAULT_ADMIN_TAGS_ORDER_BY_DIRECTION,
  toAdminTagsFilters,
} from '~/client/admin/tag-filters';
import { useUrlFilters } from '~/client/use-url-filters';
import { AdminTagDeleteDialog } from '~/components/dialogs/admin-tag-delete-dialog';
import { AdminTagUpdateDialog } from '~/components/dialogs/admin-tag-update-dialog';
import { AdminTagTypeBadge } from '~/components/general/admin-tag-type-badge';
import { FilterPill } from '~/components/general/filter-pill';

export const AdminTagsTable = () => {
  const [searchParams, setSearchParams] = useUrlFilters(ADMIN_TAGS_URL_FILTERS);

  const debouncedQuery = useDebouncedValue(searchParams.query, 500);

  const filters = toAdminTagsFilters({
    ...searchParams,
    query: debouncedQuery,
  });

  const orderByColumn = searchParams.orderByColumn ?? DEFAULT_ADMIN_TAGS_ORDER_BY_COLUMN;
  const orderByDirection = searchParams.orderByDirection ?? DEFAULT_ADMIN_TAGS_ORDER_BY_DIRECTION;

  const filtersKey = JSON.stringify(filters);
  const request = useMemo(() => adminTagsRequest(filters), [filtersKey]);

  // Keeps the current page on screen while the next one loads, rather than suspending the whole page.
  const deferredRequest = useDeferredValue(request);
  const isPlaceholderData = deferredRequest !== request;

  const { adminTags: tagsPageRef } = usePageRequest(deferredRequest);
  const refetch = useRefetch(deferredRequest);

  const reloadTags = async () => {
    await refetch();
  };

  const tagsPage = useView(AdminTagsPageView, tagsPageRef);
  const [items = []] = useListView(AdminTagListView, tagsPage?.tags);
  const tags = useViews(
    AdminTagView,
    items.map(({ node }) => node),
  );

  const rows: Array<AdminTagRow> = useMemo(() => [...tags], [tags]);

  const results = {
    data: rows,
    perPage: tagsPage?.perPage ?? 20,
    currentPage: tagsPage?.currentPage ?? 1,
    totalPages: tagsPage?.totalPages ?? 1,
  };

  // Removing the only tag on the last page leaves the URL past the end, so step back to the new last page.
  useEffect(() => {
    if (!tagsPage || isPlaceholderData) {
      return;
    }

    const lastPage = Math.max(tagsPage.totalPages, 1);

    if (tagsPage.currentPage <= lastPage) {
      return;
    }

    void setSearchParams(
      {
        page: lastPage === 1 ? null : lastPage,
      },
      {
        history: 'replace',
      },
    );
  }, [tagsPage, isPlaceholderData]);

  const hasFilters =
    searchParams.query !== '' ||
    searchParams.type !== null ||
    searchParams.subjectType !== null ||
    searchParams.source !== null;

  const onSearchChange = (value: string) => {
    // Replace so typing doesn't add a history entry per keystroke, and reset
    // pagination so a new search never lands on an empty page.
    void setSearchParams(
      {
        query: value,
        page: null,
      },
      {
        history: 'replace',
        debounceMs: 300,
      },
    );
  };

  const onClearFilters = () => {
    void setSearchParams({
      query: '',
      type: null,
      subjectType: null,
      source: null,
      page: null,
    });
  };

  const onPaginationChange = (newPage: number, newPerPage: number) => {
    void setSearchParams({
      page: newPage,
      perPage: newPerPage,
    });
  };

  const onSortChange = (column: TAdminTagOrderByColumn) => {
    const direction = column === orderByColumn && orderByDirection === 'desc' ? 'asc' : 'desc';

    const isDefaultSort =
      column === DEFAULT_ADMIN_TAGS_ORDER_BY_COLUMN && direction === DEFAULT_ADMIN_TAGS_ORDER_BY_DIRECTION;

    void setSearchParams({
      orderByColumn: isDefaultSort ? null : column,
      orderByDirection: isDefaultSort ? null : direction,
      page: null,
    });
  };

  const columns = useMemo(() => {
    const formatRelative = (date: string) => DateTime.fromISO(date).setLocale('en-US').toRelative();
    const formatFull = (date: string) => formatDate(date, { dateStyle: 'medium', timeStyle: 'short' });

    const sortableHeader = (label: string, column: TAdminTagOrderByColumn) => {
      const isActive = column === orderByColumn;

      const SortIcon = !isActive ? ChevronsUpDownIcon : orderByDirection === 'asc' ? ChevronUpIcon : ChevronDownIcon;

      return (
        <button
          type="button"
          className="-ml-1 flex items-center gap-1 whitespace-nowrap rounded px-1 hover:text-foreground"
          onClick={() => onSortChange(column)}
        >
          {label}
          <SortIcon className={isActive ? 'h-4 w-4 text-foreground' : 'h-4 w-4 opacity-50'} />
        </button>
      );
    };

    return [
      {
        header: 'Tag',
        cell: ({ row }) => (
          <div className="min-w-[12rem] max-w-[28rem] space-y-1 whitespace-normal">
            <AdminTagTypeBadge type={row.original.type} />

            <p
              data-testid="admin-tag-description"
              className="line-clamp-2 [overflow-wrap:anywhere]"
              title={row.original.description}
            >
              {row.original.description}
            </p>
          </div>
        ),
      },
      {
        header: 'Applies to',
        cell: ({ row }) => <AdminTagSubjectCell tag={row.original} />,
      },
      {
        header: 'Added by',
        cell: ({ row }) => <AdminTagSourceCell tag={row.original} />,
      },
      {
        id: 'createdAt',
        header: () => sortableHeader('Created', 'createdAt'),
        cell: ({ row }) => (
          <time
            className="whitespace-nowrap text-muted-foreground"
            dateTime={row.original.createdAt}
            title={formatFull(row.original.createdAt)}
          >
            {formatRelative(row.original.createdAt)}
          </time>
        ),
      },
      {
        id: 'updatedAt',
        header: () => sortableHeader('Updated', 'updatedAt'),
        cell: ({ row }) => (
          <time
            className="whitespace-nowrap text-muted-foreground"
            dateTime={row.original.updatedAt}
            title={formatFull(row.original.updatedAt)}
          >
            {formatRelative(row.original.updatedAt)}
          </time>
        ),
      },
      {
        id: 'actions',
        cell: ({ row }) => <AdminTagRowActions tag={row.original} onTagsChanged={reloadTags} />,
      },
    ] satisfies Array<DataTableColumnDef<AdminTagRow>>;
  }, [orderByColumn, orderByDirection, reloadTags]);

  return (
    <div>
      <div className="my-6 flex flex-col gap-3">
        <Input
          type="search"
          placeholder="Search by description, user or organisation"
          value={searchParams.query}
          onChange={(e) => onSearchChange(e.target.value)}
        />

        <div className="flex flex-wrap items-center gap-2">
          <FilterPill
            icon={TagIcon}
            label="Tag"
            value={searchParams.type}
            onChange={(value) =>
              void setSearchParams({
                type: ZAdminTagTypeSchema.nullable().catch(null).parse(value),
                page: null,
              })
            }
            options={ZAdminTagTypeSchema.options.map((type) => ({
              value: type,
              label: ADMIN_TAG_TYPE_MAP[type],
            }))}
          />

          <FilterPill
            icon={TargetIcon}
            label="Applies to"
            value={searchParams.subjectType}
            onChange={(value) =>
              void setSearchParams({
                subjectType: ZAdminTagSubjectTypeSchema.nullable().catch(null).parse(value),
                page: null,
              })
            }
            options={[
              {
                value: 'user',
                label: 'Users',
              },
              {
                value: 'organisation',
                label: 'Organisations',
              },
            ]}
          />

          <FilterPill
            icon={UserCogIcon}
            label="Added by"
            value={searchParams.source}
            onChange={(value) =>
              void setSearchParams({
                source: ZAdminTagSourceSchema.nullable().catch(null).parse(value),
                page: null,
              })
            }
            options={[
              {
                value: 'admin',
                label: 'An admin',
              },
              {
                value: 'rule',
                label: 'A rule',
              },
            ]}
          />
        </div>
      </div>

      <div className="relative">
        <DataTable
          columns={columns}
          data={results.data}
          getRowId={(row) => row.id}
          rowClassName="text-sm"
          perPage={results.perPage}
          currentPage={results.currentPage}
          totalPages={results.totalPages}
          onPaginationChange={onPaginationChange}
          hasFilters={hasFilters}
          onClearFilters={onClearFilters}
        >
          {(table) => <DataTablePagination additionalInformation="VisibleCount" table={table} />}
        </DataTable>

        {isPlaceholderData && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50">
            <LoaderIcon className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        )}
      </div>
    </div>
  );
};

type AdminTagRow = {
  id: string;
  type: TAdminTagType;
  description: string;
  userId: number | null;
  userEmail: string | null;
  organisationId: string | null;
  organisationName: string | null;
  createdByUserEmail: string | null;
  adminRuleId: string | null;
  adminRuleName: string | null;
  createdAt: string;
  updatedAt: string;
};

type AdminTagCellProps = {
  tag: AdminTagRow;
};

/**
 * The dialogs sit outside the menu so picking an item closes the menu instead of leaving it open
 * behind the dialog.
 */
const AdminTagRowActions = ({ tag, onTagsChanged }: AdminTagCellProps & { onTagsChanged: () => Promise<void> }) => {
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Actions">
          <MoreHorizontalIcon className="h-5 w-5 text-muted-foreground" />
        </DropdownMenuTrigger>

        <DropdownMenuContent className="w-44" align="end">
          <DropdownMenuItem onClick={() => setIsUpdateDialogOpen(true)}>
            <PencilIcon className="mr-2 h-4 w-4" />
            Edit
          </DropdownMenuItem>

          <DropdownMenuItem onClick={() => setIsDeleteDialogOpen(true)}>
            <Trash2Icon className="mr-2 h-4 w-4" />
            Remove
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AdminTagUpdateDialog
        tag={tag}
        open={isUpdateDialogOpen}
        onOpenChange={setIsUpdateDialogOpen}
        onUpdated={onTagsChanged}
      />

      <AdminTagDeleteDialog
        tag={tag}
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        onDeleted={onTagsChanged}
      />
    </>
  );
};

const AdminTagSubjectCell = ({ tag }: AdminTagCellProps) => {
  if (tag.userId !== null) {
    return (
      <Link href={`/admin/users/${tag.userId}`} className="flex max-w-[13rem] items-center gap-2 hover:underline">
        <UserIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="sr-only">User</span>
        <span className="truncate">{tag.userEmail}</span>
      </Link>
    );
  }

  if (tag.organisationId !== null) {
    return (
      <Link
        href={`/admin/organisations/${tag.organisationId}`}
        className="flex max-w-[13rem] items-center gap-2 hover:underline"
      >
        <Building2Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="sr-only">Organisation</span>
        <span className="truncate">{tag.organisationName}</span>
      </Link>
    );
  }

  return <span className="text-muted-foreground">-</span>;
};

const AdminTagSourceCell = ({ tag }: AdminTagCellProps) => {
  if (tag.adminRuleId !== null) {
    const ruleName = tag.adminRuleName;

    return (
      <Link
        href={`/admin/rules/${tag.adminRuleId}`}
        className="block max-w-[11rem] truncate hover:underline"
        title={ruleName ?? undefined}
      >
        Rule: {ruleName}
      </Link>
    );
  }

  if (tag.createdByUserEmail !== null) {
    return (
      <span className="block max-w-[11rem] truncate" title={tag.createdByUserEmail}>
        {tag.createdByUserEmail}
      </span>
    );
  }

  return <span className="text-muted-foreground">Deleted user or rule</span>;
};
