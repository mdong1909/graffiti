import { useDebouncedValue } from '@graffiti/lib/client-only/hooks/use-debounced-value';
import { ADMIN_TAG_TYPE_MAP } from '@graffiti/lib/constants/admin-tags-translations';
import { ZAdminTagTypeSchema } from '@graffiti/lib/types/admin-tags';
import type { TAdminTagType } from '@graffiti/lib/types/admin-tags';
import { ZAdminTagSubjectTypeSchema } from '@graffiti/lib/types/admin/tags';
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
import { Box, Group, Stack, Text, VisuallyHidden } from '@mantine/core';
import { Link } from '@void/react';
import {
  ChevronDownIcon,
  ChevronsUpDownIcon,
  ChevronUpIcon,
  LoaderIcon,
  MoreHorizontalIcon,
  PencilIcon,
  TagIcon,
  TargetIcon,
  Trash2Icon,
  UserIcon,
  UsersIcon,
} from 'lucide-react';
import { DateTime } from 'luxon';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useListView, useRefetch, useView, useViews } from 'react-fate';
import { usePageRequest } from 'void-fate/react';

import { formatDate } from '@graffiti/lib/utils/format-date';
import {
  ADMIN_TAGS_URL_FILTERS,
  DEFAULT_ADMIN_TAGS_ORDER_BY_COLUMN,
  DEFAULT_ADMIN_TAGS_ORDER_BY_DIRECTION,
  toAdminTagsFilters,
} from '~/client/admin/tag-filters';
import { AdminTagListView, AdminTagsPageView, AdminTagView, adminTagsRequest } from '~/client/admin/tags-views';
import { useUrlFilters } from '~/client/use-url-filters';
import { AdminTagDeleteDialog } from '~/components/dialogs/admin-tag-delete-dialog';
import { AdminTagUpdateDialog } from '~/components/dialogs/admin-tag-update-dialog';
import { AdminTagTypeBadge } from '~/components/general/admin-tag-type-badge';
import { FilterPill } from '~/components/general/filter-pill';
import classes from './tables.module.css';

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

  const hasFilters = searchParams.query !== '' || searchParams.type !== null || searchParams.subjectType !== null;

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
        <button type="button" className={classes.tagSortButton} onClick={() => onSortChange(column)}>
          {label}
          <SortIcon size={16} className={classes.tagSortIcon} data-active={isActive || undefined} />
        </button>
      );
    };

    return [
      {
        header: 'Tag',
        cell: ({ row }) => (
          <Stack gap={4} miw="12rem" maw="28rem" className={classes.wrap}>
            <AdminTagTypeBadge type={row.original.type} />

            <p data-testid="admin-tag-description" className={classes.description} title={row.original.description}>
              {row.original.description}
            </p>
          </Stack>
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
          <time className={classes.time} dateTime={row.original.createdAt} title={formatFull(row.original.createdAt)}>
            {formatRelative(row.original.createdAt)}
          </time>
        ),
      },
      {
        id: 'updatedAt',
        header: () => sortableHeader('Updated', 'updatedAt'),
        cell: ({ row }) => (
          <time className={classes.time} dateTime={row.original.updatedAt} title={formatFull(row.original.updatedAt)}>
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
      <Stack my="lg" gap="sm">
        <Input
          type="search"
          placeholder="Search by description, user or team"
          value={searchParams.query}
          onChange={(e) => onSearchChange(e.target.value)}
        />

        <Group gap="xs">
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
                value: 'team',
                label: 'Teams',
              },
            ]}
          />
        </Group>
      </Stack>

      <Box pos="relative">
        <DataTable
          columns={columns}
          data={results.data}
          getRowId={(row) => row.id}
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
          <div className={classes.loadingOverlay}>
            <LoaderIcon size={32} className={classes.spinner} />
          </div>
        )}
      </Box>
    </div>
  );
};

type AdminTagRow = {
  id: string;
  type: TAdminTagType;
  description: string;
  userId: number | null;
  userEmail: string | null;
  teamId: number | null;
  teamName: string | null;
  createdByUserEmail: string | null;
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
          <MoreHorizontalIcon size={20} className={classes.dimmedIcon} />
        </DropdownMenuTrigger>

        <DropdownMenuContent className={classes.menuNarrow} align="end">
          <DropdownMenuItem onClick={() => setIsUpdateDialogOpen(true)}>
            <PencilIcon size={16} className={classes.itemIcon} />
            Edit
          </DropdownMenuItem>

          <DropdownMenuItem onClick={() => setIsDeleteDialogOpen(true)}>
            <Trash2Icon size={16} className={classes.itemIcon} />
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
      <Link href={`/admin/users/${tag.userId}`} className={classes.subjectLink}>
        <UserIcon size={16} className={classes.subjectIcon} />
        <VisuallyHidden component="span">User</VisuallyHidden>
        <span className={classes.truncate}>{tag.userEmail}</span>
      </Link>
    );
  }

  if (tag.teamId !== null) {
    return (
      <Link href={`/admin/teams/${tag.teamId}`} className={classes.subjectLink}>
        <UsersIcon size={16} className={classes.subjectIcon} />
        <VisuallyHidden component="span">Team</VisuallyHidden>
        <span className={classes.truncate}>{tag.teamName}</span>
      </Link>
    );
  }

  return (
    <Text span c="dimmed" inherit>
      -
    </Text>
  );
};

const AdminTagSourceCell = ({ tag }: AdminTagCellProps) => {
  if (tag.createdByUserEmail !== null) {
    return (
      <Text span display="block" maw="11rem" truncate inherit title={tag.createdByUserEmail}>
        {tag.createdByUserEmail}
      </Text>
    );
  }

  return (
    <Text span c="dimmed" inherit>
      Deleted user
    </Text>
  );
};
