import { useDebouncedValue } from "@graffiti/client/hooks/use-debounced-value.ts";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { SkeletonLines } from "@graffiti/ui/loading/Skeletons";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { PersonCell } from "@graffiti/ui/tables/PersonCell";
import { RowDetails } from "@graffiti/ui/tables/RowDetails";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { Button, Group, Select, Stack, TextInput } from "@mantine/core";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { Suspense, useDeferredValue, useState } from "react";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";

import { useUrlFilters } from "~/client/url/use-url-filters";

import {
  ADMIN_USERS_URL_FILTERS,
  AdminUserRowListView,
  AdminUserRowView,
  AdminUsersPageView,
  adminUsersRequest,
  toAdminUsersFilters,
} from "./users-views";
import type { TAdminUsersFilters } from "./users-views";

/** Everyone with an account, to search and filter. A row opens beside the table. */
export const AdminPeople = () => {
  const [searchParams, setSearchParams] = useUrlFilters(ADMIN_USERS_URL_FILTERS);

  const debouncedQuery = useDebouncedValue(searchParams.query, 500);

  const filters = toAdminUsersFilters({
    ...searchParams,
    query: debouncedQuery,
  });

  // While the next page loads, the deferred filters keep the last one on screen instead of suspending the table.
  const shownFilters = useDeferredValue(filters);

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

  return (
    <Stack gap="md">
      <Group gap="xs">
        <TextInput
          flex="1 1 12rem"
          aria-label="Search people"
          placeholder="Search by name or email"
          leftSection={<MagnifyingGlassIcon size={16} />}
          value={searchParams.query}
          onChange={(event) => onSearchChange(event.currentTarget.value)}
        />
        <Select
          w={176}
          aria-label="Filter by role"
          allowDeselect={false}
          data={ROLE_OPTIONS}
          value={searchParams.role ?? ALL_ROLES}
          onChange={(value) =>
            void setSearchParams({
              role: Object.values(TeamMemberRole).find((role) => role === value) ?? null,
              page: null,
            })
          }
        />
      </Group>

      <Suspense fallback={<SkeletonLines lines={5} gap={38} />}>
        <PeopleTable
          filters={shownFilters}
          isLoading={filters !== shownFilters}
          onPageChange={(page, perPage) =>
            void setSearchParams({
              page,
              perPage,
            })
          }
        />
      </Suspense>
    </Stack>
  );
};

type PeopleTableProps = {
  filters: TAdminUsersFilters;
  isLoading: boolean;
  onPageChange: (page: number, perPage: number) => void;
};

const PeopleTable = ({ filters, isLoading, onPageChange }: PeopleTableProps) => {
  const { adminUsers: pageRef } = usePageRequest(adminUsersRequest(filters));
  const [openId, setOpenId] = useState<string | null>(null);

  const page = useView(AdminUsersPageView, pageRef);
  const [items = []] = useListView(AdminUserRowListView, page?.users);
  const users = useViews(
    AdminUserRowView,
    items.map(({ node }) => node),
  );

  if (!page || users.length === 0) {
    return <EmptyNote bordered>No one matches</EmptyNote>;
  }

  const rows = users.map((user) => ({
    ...user,
    id: String(user.id),
  }));

  const index = rows.findIndex(({ id }) => id === openId);
  const person = rows[index];
  const previous = rows[index - 1];
  const next = index === -1 ? undefined : rows[index + 1];

  return (
    <div aria-busy={isLoading}>
      <DataTable
        label="People"
        columns={COLUMNS}
        rows={rows}
        openId={openId}
        onOpen={setOpenId}
        footer={
          <TablePages
            page={page.currentPage}
            perPage={page.perPage}
            total={page.count}
            onPageChange={(nextPage) => onPageChange(nextPage, page.perPage)}
            onPerPageChange={(perPage) => onPageChange(1, perPage)}
          />
        }
      />

      <RowDetails
        isOpen={person !== undefined}
        title={person?.name || person?.email || ""}
        description={person?.email}
        facts={
          person
            ? [
                [
                  { label: "Role", value: <Role person={person} /> },
                  { label: "Documents", value: person.documentCount },
                ],
                [
                  { label: "Joined", value: formatDate(person.createdAt) },
                  { label: "Last signed in", value: <LastSignedIn person={person} /> },
                ],
              ]
            : []
        }
        action={
          person && (
            <Button component={Link} href={`/admin/users/${person.id}`} variant="default" fullWidth>
              Open account
            </Button>
          )
        }
        onPrevious={previous && (() => setOpenId(previous.id))}
        onNext={next && (() => setOpenId(next.id))}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
};

const Role = ({ person: { role } }: { person: Person }) =>
  role ? (
    <Badge tone={role === TeamMemberRole.ADMIN ? "accent" : "neutral"}>
      {TEAM_MEMBER_ROLE_MAP[role]}
    </Badge>
  ) : (
    <NoValue>None</NoValue>
  );

const LastSignedIn = ({ person: { lastSignedIn } }: { person: Person }) =>
  lastSignedIn ? formatDate(lastSignedIn) : <NoValue>Never</NoValue>;

const COLUMNS: ReadonlyArray<TableColumn<Person>> = [
  {
    key: "name",
    label: "Person",
    minWidth: 210,
    render: ({ name, email }) => <PersonCell name={name} detail={email} />,
  },
  {
    key: "role",
    label: "Role",
    minWidth: 150,
    render: (person) => <Role person={person} />,
  },
  {
    key: "documents",
    label: "Documents",
    isNumber: true,
    render: ({ documentCount }) => documentCount,
  },
  {
    key: "lastSignedIn",
    label: "Last signed in",
    minWidth: 120,
    render: (person) => <LastSignedIn person={person} />,
  },
];

const ALL_ROLES = "ALL";

const ROLE_OPTIONS = [
  { value: ALL_ROLES, label: "All users" },
  ...Object.values(TeamMemberRole).map((role) => ({
    value: role,
    label: TEAM_MEMBER_ROLE_MAP[role],
  })),
];

type Person = {
  id: string;
  name: string;
  email: string;
  role: TeamMemberRole | null;
  documentCount: number;
  createdAt: string;
  lastSignedIn: string | null;
};
