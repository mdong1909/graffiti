import { useDebouncedValue } from "@graffiti/client/hooks/use-debounced-value.ts";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { Button } from "@graffiti/ui/primitives/button";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import { DataTablePagination } from "@graffiti/ui/primitives/data-table-pagination";
import { Input } from "@graffiti/ui/primitives/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { SkeletonLines } from "@graffiti/ui/primitives/skeletons";
import { Box } from "@mantine/core";
import { CircleNotchIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { Suspense, useDeferredValue, useMemo } from "react";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";

import {
  ADMIN_USERS_URL_FILTERS,
  AdminUserRowListView,
  AdminUserRowView,
  AdminUsersPageView,
  adminUsersRequest,
  toAdminUsersFilters,
} from "~/client/admin/users-views";
import type { TAdminUsersFilters } from "~/client/admin/users-views";
import { useUrlFilters } from "~/client/url/use-url-filters";

import classes from "../ui/tables.module.css";

export const AdminDashboardUsersTable = () => {
  const [searchParams, setSearchParams] = useUrlFilters(ADMIN_USERS_URL_FILTERS);

  const debouncedQuery = useDebouncedValue(searchParams.query, 500);

  const { role, page, perPage } = searchParams;

  const filters = useMemo(
    () =>
      toAdminUsersFilters({
        query: debouncedQuery,
        role,
        page,
        perPage,
      }),
    [debouncedQuery, role, page, perPage],
  );

  // While the next page loads, the deferred filters keep the last one on screen instead of suspending the table.
  const shownFilters = useDeferredValue(filters);

  const onPaginationChange = (newPage: number, newPerPage: number) => {
    void setSearchParams({
      page: newPage,
      perPage: newPerPage,
    });
  };

  const onSearchChange = (value: string) => {
    // Replace so typing doesn't add a history entry per keystroke, and reset
    // pagination so a new search never lands on an empty page.
    void setSearchParams(
      {
        query: value,
        page: null,
      },
      {
        history: "replace",
        debounceMs: 300,
      },
    );
  };

  const onRoleChange = (value: string) => {
    void setSearchParams({
      role: Object.values(TeamMemberRole).find((role) => role === value) ?? null,
      page: null,
    });
  };

  return (
    <div>
      <div className={classes.filterBar}>
        <Input
          type="text"
          placeholder="Search by name or email"
          value={searchParams.query}
          onChange={(e) => onSearchChange(e.target.value)}
        />

        <Select value={searchParams.role ?? ALL_ROLES_VALUE} onValueChange={onRoleChange}>
          <SelectTrigger className={classes.filterSelect} aria-label="Filter by role">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_ROLES_VALUE}>All users</SelectItem>
            {Object.values(TeamMemberRole).map((role) => (
              <SelectItem key={role} value={role}>
                {TEAM_MEMBER_ROLE_MAP[role]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Box pos="relative">
        <Suspense fallback={<SkeletonLines lines={5} gap={38} />}>
          <AdminUsersResults filters={shownFilters} onPaginationChange={onPaginationChange} />
        </Suspense>

        {filters !== shownFilters && (
          <div className={classes.loadingOverlay}>
            <CircleNotchIcon size={32} className={classes.spinner} />
          </div>
        )}
      </Box>
    </div>
  );
};

const AdminUsersResults = ({
  filters,
  onPaginationChange,
}: {
  filters: TAdminUsersFilters;
  onPaginationChange: (page: number, perPage: number) => void;
}) => {
  const { adminUsers: usersPageRef } = usePageRequest(adminUsersRequest(filters));

  const usersPage = useView(AdminUsersPageView, usersPageRef);
  const [items = []] = useListView(AdminUserRowListView, usersPage?.users);
  const users = useViews(
    AdminUserRowView,
    items.map(({ node }) => node),
  );

  const results = {
    data: [...users],
    perPage: usersPage?.perPage ?? 10,
    currentPage: usersPage?.currentPage ?? 1,
    totalPages: usersPage?.totalPages ?? 1,
  };

  const columns = useMemo(() => {
    return [
      {
        header: "ID",
        accessorKey: "id",
        cell: ({ row }) => <div>{row.original.id}</div>,
      },
      {
        header: "Name",
        accessorKey: "name",
        cell: ({ row }) => <div>{row.original.name}</div>,
      },
      {
        header: "Email",
        accessorKey: "email",
        cell: ({ row }) => <div>{row.original.email}</div>,
      },
      {
        header: "Role",
        accessorKey: "role",
        cell: ({ row }) => (row.original.role ? TEAM_MEMBER_ROLE_MAP[row.original.role] : "None"),
      },
      {
        header: "Documents",
        accessorKey: "documentCount",
      },
      {
        header: "",
        accessorKey: "edit",
        cell: ({ row }) => {
          return (
            <Button className={classes.editButton} asChild>
              <Link href={`/admin/users/${row.original.id}`}>
                <PencilSimpleIcon size={16} className={classes.buttonIcon} />
                Edit
              </Link>
            </Button>
          );
        },
      },
    ] satisfies Array<DataTableColumnDef<(typeof results)["data"][number]>>;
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
      {(table) => <DataTablePagination additionalInformation="VisibleCount" table={table} />}
    </DataTable>
  );
};

const ALL_ROLES_VALUE = "ALL";
