import { useDebouncedValue } from "@graffiti/client/hooks/use-debounced-value.ts";
import { STAFF_ROLES } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { formatPhoneText } from "@graffiti/shared/phone.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListFilters } from "@graffiti/ui/ListFilters";
import { SkeletonLines } from "@graffiti/ui/loading/Skeletons";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { PersonCell } from "@graffiti/ui/tables/PersonCell";
import { RowDetails } from "@graffiti/ui/tables/RowDetails";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { ActionIcon, Button, Group, Select, Stack, Switch, Text } from "@mantine/core";
import { TrashIcon } from "@phosphor-icons/react";
import { Suspense, useDeferredValue, useMemo, useState } from "react";
import type { KeyboardEvent } from "react";
import { useListView, useRequest, useView, useViews } from "react-fate";

import { useSession } from "~/client/auth/session";

import {
  AdminUserRowListView,
  AdminUserRowView,
  AdminUsersPageView,
  adminUsersRequest,
  INITIAL_PEOPLE_FILTERS,
} from "./people-views";
import type { TPeopleFilters } from "./people-views";
import { PersonActions } from "./person-actions";
import { useRefetchOnTeamDataChange } from "./team-data-changed";
import { isSameAccess } from "./team-settings-form";
import type { MemberChanges } from "./team-settings-form";

import classes from "./team-members-table.module.css";

export type TeamMemberItem = MemberAccess & {
  id: string;
  userId: number;
  email: string;
  name: string | null;
  avatarImageId: string | null;
};

type TeamMembersTableProps = {
  /** The team's members now. Anyone else listed has left. */
  members: ReadonlyArray<TeamMemberItem>;
  ownerUserId: number;
  changes: MemberChanges;
  onChange: (changes: MemberChanges) => void;
};

/**
 * Everyone with an account, past members last. A new role, admin or a removal waits here until the page is saved; the rest
 * of what an admin can do is beside the table, in the row's details.
 */
export const TeamMembersTable = ({
  members,
  ownerUserId,
  changes,
  onChange,
}: TeamMembersTableProps) => {
  const [filters, setFilters] = useState(INITIAL_PEOPLE_FILTERS);
  const [words, setWords] = useState("");
  const query = useDebouncedValue(words.trim(), 300) || undefined;

  const wanted = useMemo(
    () => ({
      ...filters,
      query,
    }),
    [filters, query],
  );

  // While the next page loads, the deferred filters keep the last one on screen instead of suspending the table.
  const shown = useDeferredValue(wanted);

  const onFilter = (change: TPeopleFilters) =>
    setFilters((current) => ({
      ...current,
      ...change,
      page: 1,
    }));

  return (
    <Stack gap="md">
      <div onKeyDown={onFilterKeyDown}>
        <ListFilters
          title="Filter members"
          search={{
            label: "Search members",
            value: words,
            onChange: (next) => {
              setWords(next);
              onFilter({});
            },
          }}
          choices={[
            {
              title: "Role",
              options: ROLE_OPTIONS,
              value: filters.role ?? null,
              initial: null,
              onChange: (value) => onFilter({ role: STAFF_ROLES.find((role) => role === value) }),
            },
            {
              title: "Access",
              options: [{ value: "admin", label: "Admin" }],
              value: filters.isAdmin ? "admin" : null,
              initial: null,
              onChange: (value) => onFilter({ isAdmin: value === "admin" ? true : undefined }),
            },
          ]}
          onClear={() => onFilter({ role: undefined, isAdmin: undefined })}
        />
      </div>

      <Suspense fallback={<SkeletonLines lines={5} gap={38} />}>
        <MemberRows
          members={members}
          ownerUserId={ownerUserId}
          changes={changes}
          onChange={onChange}
          filters={shown}
          isLoading={wanted !== shown}
          onPageChange={(page, perPage) =>
            setFilters((current) => ({
              ...current,
              page,
              perPage,
            }))
          }
        />
      </Suspense>
    </Stack>
  );
};

/** The table sits in the settings form, which Enter in the search box would otherwise save. */
const onFilterKeyDown = (event: KeyboardEvent) => {
  if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
    event.preventDefault();
  }
};

type MemberRowsProps = TeamMembersTableProps & {
  filters: TPeopleFilters;
  isLoading: boolean;
  onPageChange: (page: number, perPage: number) => void;
};

const MemberRows = ({
  members,
  ownerUserId,
  changes,
  onChange,
  filters,
  isLoading,
  onPageChange,
}: MemberRowsProps) => {
  const { user: viewer } = useSession();

  const request = adminUsersRequest(filters);
  const { adminUsers: pageRef } = useRequest(request);
  useRefetchOnTeamDataChange(request);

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

  const rows = users.map((user): Person => {
    const member = members.find(({ userId }) => userId === user.id) ?? null;

    return {
      ...user,
      id: String(user.id),
      member,
      change: member ? changes[member.id] : undefined,
    };
  });

  const onUndo = (id: string) =>
    onChange(Object.fromEntries(Object.entries(changes).filter(([key]) => key !== id)));

  const onRemove = (id: string) =>
    onChange({
      ...changes,
      [id]: null,
    });

  const onSetAccess = (member: TeamMemberItem, change: Partial<MemberAccess>) => {
    const access = {
      ...getAccess(member, changes[member.id]),
      ...change,
    };

    if (isSameAccess(member, access)) {
      onUndo(member.id);
      return;
    }

    onChange({
      ...changes,
      [member.id]: access,
    });
  };

  const columns: ReadonlyArray<TableColumn<Person>> = [
    NAME_COLUMN,
    {
      key: "role",
      label: "Role",
      minWidth: 210,
      render: (row) =>
        row.member && !isContractor(row.member) ? (
          <MemberControl
            member={row.member}
            change={row.change}
            canRemove={row.member.userId !== ownerUserId && row.member.userId !== viewer.id}
            onPickRole={(role) => row.member && onSetAccess(row.member, { role })}
            onRemove={() => row.member && onRemove(row.member.id)}
            onUndo={() => row.member && onUndo(row.member.id)}
          />
        ) : (
          <Role person={row} />
        ),
    },
    {
      key: "admin",
      label: "Admin",
      minWidth: 80,
      render: ({ member, change }) =>
        member && change !== null && !isContractor(member) ? (
          <AdminControl
            member={member}
            change={change}
            isOwner={member.userId === ownerUserId}
            isViewer={member.userId === viewer.id}
            onToggle={(isAdmin) => onSetAccess(member, { isAdmin })}
          />
        ) : null,
    },
    ...FACT_COLUMNS,
  ];

  const index = rows.findIndex(({ id }) => id === openId);
  const person = rows[index];
  const previous = rows[index - 1];
  const next = index === -1 ? undefined : rows[index + 1];

  return (
    <div aria-busy={isLoading}>
      <DataTable
        label="Members"
        columns={columns}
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
                  { label: "WhatsApp", value: <Whatsapp person={person} /> },
                  { label: "Documents", value: person.documentCount },
                ],
                [
                  { label: "Joined", value: <ShortDate at={person.createdAt} /> },
                  { label: "Last signed in", value: <LastSignedIn person={person} /> },
                ],
              ]
            : []
        }
        action={
          person && (
            <Suspense fallback={<SkeletonLines lines={2} gap={24} />}>
              <PersonActions
                key={person.id}
                userId={Number(person.id)}
                isMember={person.member !== null}
              />
            </Suspense>
          )
        }
        onPrevious={previous && (() => setOpenId(previous.id))}
        onNext={next && (() => setOpenId(next.id))}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
};

type MemberControlProps = {
  member: TeamMemberItem;
  change: MemberAccess | null | undefined;
  canRemove: boolean;
  onPickRole: (role: EstateMemberRole) => void;
  onRemove: () => void;
  onUndo: () => void;
};

const MemberControl = ({
  member,
  change,
  canRemove,
  onPickRole,
  onRemove,
  onUndo,
}: MemberControlProps) => {
  const name = member.name || member.email;

  if (change === null) {
    return (
      <Button variant="default" size="xs" aria-label={`Undo removing ${name}`} onClick={onUndo}>
        Undo
      </Button>
    );
  }

  return (
    <Group gap={8} wrap="nowrap">
      <Select
        className={classes.role}
        size="xs"
        aria-label={`Role for ${name}`}
        data={ROLE_OPTIONS}
        value={getAccess(member, change).role}
        allowDeselect={false}
        onChange={(next) => next && onPickRole(next)}
      />
      {canRemove && (
        <ActionIcon variant="subtle" color="gray" aria-label={`Remove ${name}`} onClick={onRemove}>
          <TrashIcon size={16} />
        </ActionIcon>
      )}
    </Group>
  );
};

type AdminControlProps = {
  member: TeamMemberItem;
  change: MemberAccess | undefined;
  isOwner: boolean;
  isViewer: boolean;
  onToggle: (isAdmin: boolean) => void;
};

/** The owner is always an admin, and turning off your own would lock you out of this page. */
const AdminControl = ({ member, change, isOwner, isViewer, onToggle }: AdminControlProps) =>
  isOwner ? (
    <Text size="xs" c="dimmed">
      Owner
    </Text>
  ) : (
    <Switch
      size="xs"
      aria-label={`Admin: ${member.name || member.email}`}
      checked={getAccess(member, change).isAdmin}
      disabled={isViewer}
      onChange={(event) => onToggle(event.currentTarget.checked)}
    />
  );

/** Their role can't change, and their vendor's page is where their access ends. */
const isContractor = ({ role }: Pick<TeamMemberItem, "role">) =>
  role === EstateMemberRole.CONTRACTOR;

/** What the member will be once the page is saved. */
const getAccess = (
  { role, isAdmin }: TeamMemberItem,
  change: MemberAccess | null | undefined,
): MemberAccess => change ?? { role, isAdmin };

const Role = ({ person: { role, isAdmin } }: { person: Person }) =>
  role ? (
    <Group gap={6} wrap="nowrap">
      <Badge>{TEAM_MEMBER_ROLE_MAP[role]}</Badge>
      {isAdmin && <Badge tone="info">Admin</Badge>}
    </Group>
  ) : (
    <NoValue>Past member</NoValue>
  );

const LastSignedIn = ({ person: { lastSignedIn } }: { person: Person }) =>
  lastSignedIn ? <ShortDate at={lastSignedIn} /> : <NoValue>Never</NoValue>;

const ShortDate = ({ at }: { at: string }) => {
  const { timeZone } = useTimeClock();

  return formatDate(at, { timeZone });
};

const Whatsapp = ({ person: { whatsappNumber } }: { person: Person }) =>
  whatsappNumber ? formatPhoneText(whatsappNumber) : <NoValue>None yet</NoValue>;

const NAME_COLUMN: TableColumn<Person> = {
  key: "name",
  label: "Person",
  minWidth: 210,
  render: ({ name, email, member, change }) => (
    <PersonCell
      name={name || email}
      src={formatAvatarUrl(member?.avatarImageId)}
      detail={change === null ? "Removed when you save" : name ? email : undefined}
    />
  ),
};

const FACT_COLUMNS: ReadonlyArray<TableColumn<Person>> = [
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

const ROLE_OPTIONS = STAFF_ROLES.map((role) => ({
  value: role,
  label: TEAM_MEMBER_ROLE_MAP[role],
}));

type Person = {
  id: string;
  name: string;
  email: string;
  role: EstateMemberRole | null;
  isAdmin: boolean;
  documentCount: number;
  createdAt: string;
  lastSignedIn: string | null;
  whatsappNumber: string | null;
  /** Null once their membership has ended. */
  member: TeamMemberItem | null;
  /** Not saved yet: their new access, or null to remove them. */
  change: MemberAccess | null | undefined;
};
