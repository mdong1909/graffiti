import { TeamType } from '@graffiti/db/enums';
import { TEAM_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/teams-translations';
import { ZUrlSearchParamsSchema } from '@graffiti/lib/types/search-params';
import { formatDate } from '@graffiti/lib/utils/format-date';
import { Badge } from '@graffiti/ui/primitives/badge';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import { DataTablePagination } from '@graffiti/ui/primitives/data-table-pagination';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@graffiti/ui/primitives/hover-card';
import { Link } from '@void/react';
import { useMemo } from 'react';
import { useListView, useView, useViews } from 'react-fate';
import { usePageRequest } from 'void-fate/react';

import {
  AdminUserTeamListView,
  AdminUserTeamView,
  AdminUserTeamsPageView,
  adminUserTeamsRequest,
} from '~/client/admin/users-views';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

type AdminUserTeamsTableProps = {
  userId: number;
};

export const AdminUserTeamsTable = ({ userId }: AdminUserTeamsTableProps) => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const parsedSearchParams = ZUrlSearchParamsSchema.parse(Object.fromEntries(searchParams ?? []));

  const { adminUserTeams: teamsPageRef } = usePageRequest(
    adminUserTeamsRequest({
      userId,
      query: parsedSearchParams.query,
      page: parsedSearchParams.page,
      perPage: parsedSearchParams.perPage,
    }),
  );

  const teamsPage = useView(AdminUserTeamsPageView, teamsPageRef);
  const [items = []] = useListView(AdminUserTeamListView, teamsPage?.teams);
  const teams = useViews(
    AdminUserTeamView,
    items.map(({ node }) => node),
  );

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = {
    data: [...teams],
    perPage: teamsPage?.perPage ?? 10,
    currentPage: teamsPage?.currentPage ?? 1,
    totalPages: teamsPage?.totalPages ?? 1,
  };

  const columns = useMemo(() => {
    return [
      {
        header: 'Team',
        accessorKey: 'name',
        cell: ({ row }) => (
          <HoverCard>
            <HoverCardTrigger asChild>
              <Link href={`/admin/teams/${row.original.teamId}`} className="hover:underline">
                {row.original.name}
              </Link>
            </HoverCardTrigger>
            <HoverCardContent className="w-auto font-mono text-muted-foreground text-xs" align="start">
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                <dt>id</dt>
                <dd>{row.original.teamId}</dd>
                <dt>url</dt>
                <dd>{row.original.url}</dd>
              </dl>
            </HoverCardContent>
          </HoverCard>
        ),
      },
      {
        header: 'Type',
        accessorKey: 'type',
        cell: ({ row }) => (
          <Badge variant="neutral">{row.original.type === TeamType.PERSONAL ? 'Personal' : 'Team'}</Badge>
        ),
      },
      {
        header: 'Role',
        accessorKey: 'teamRole',
        cell: ({ row }) => <Badge variant="neutral">{TEAM_MEMBER_ROLE_MAP[row.original.teamRole]}</Badge>,
      },
      {
        header: 'Created At',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)['data'][number]>>;
  }, []);

  return (
    <DataTable
      columns={columns}
      data={results.data}
      perPage={results.perPage}
      currentPage={results.currentPage}
      totalPages={results.totalPages}
      onPaginationChange={onPaginationChange}
    >
      {(table) =>
        table.getPageCount() > 1 ? <DataTablePagination additionalInformation="VisibleCount" table={table} /> : null
      }
    </DataTable>
  );
};
