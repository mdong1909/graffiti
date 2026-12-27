import { formatPhoneText } from "@graffiti/shared/phone.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListFilters } from "@graffiti/ui/ListFilters";
import { EmailChangeDialog } from "@graffiti/ui/people/EmailChangeDialog";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { PersonCell } from "@graffiti/ui/tables/PersonCell";
import { RowDetails } from "@graffiti/ui/tables/RowDetails";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { ActionIcon, Button, Group, Select, Stack, Switch, Text } from "@mantine/core";
import { TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";

import type { Person, Role } from "./people";
import { ROLES, VIEWER } from "./people";

import classes from "./member-list.module.css";

/** What's been changed but not saved, by person: their new role and whether they're an admin, or null to remove them. */
export type MemberChanges = Readonly<Record<string, Access | null>>;

type Access = Pick<Person, "role" | "isAdmin">;

type MemberListProps = {
  people: ReadonlyArray<Person>;
  changes: MemberChanges;
  onChange: (changes: MemberChanges) => void;
};

/** Everyone with an account. A new role, admin or a removal waits here until the page is saved, and a row opens to change the rest. */
export const MemberList = ({ people, changes, onChange }: MemberListProps) => {
  const [role, setRole] = useState<string | null>(null);
  const [access, setAccess] = useState<string | null>(null);
  const [words, setWords] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const rows = people.filter(
    ({ name, email, role: held, isAdmin }) =>
      (role === null || held === role) &&
      (access === null || isAdmin) &&
      `${name} ${email}`.toLowerCase().includes(words.trim().toLowerCase()),
  );
  const index = rows.findIndex(({ id }) => id === openId);
  const person = rows[index];
  const previous = rows[index - 1];
  const next = index === -1 ? undefined : rows[index + 1];

  const onUndo = (id: string) =>
    onChange(Object.fromEntries(Object.entries(changes).filter(([key]) => key !== id)));

  const onRemove = (id: string) =>
    onChange({
      ...changes,
      [id]: null,
    });

  const onSetAccess = (row: Person, change: Partial<Access>) => {
    const access = {
      ...getAccess(row, changes[row.id]),
      ...change,
    };

    if (access.role === row.role && access.isAdmin === row.isAdmin) {
      onUndo(row.id);
      return;
    }

    onChange({
      ...changes,
      [row.id]: access,
    });
  };

  const columns: ReadonlyArray<TableColumn<Person>> = [
    {
      key: "name",
      label: "Person",
      minWidth: 210,
      render: ({ id, name, email }) => (
        <PersonCell name={name} detail={changes[id] === null ? "Removed when you save" : email} />
      ),
    },
    {
      key: "role",
      label: "Role",
      minWidth: 210,
      render: (row) => (
        <MemberControl
          person={row}
          change={changes[row.id]}
          onPickRole={(next) => onSetAccess(row, { role: next })}
          onRemove={() => onRemove(row.id)}
          onUndo={() => onUndo(row.id)}
        />
      ),
    },
    {
      key: "admin",
      label: "Admin",
      minWidth: 80,
      render: (row) =>
        changes[row.id] === null ? null : (
          <AdminControl
            person={row}
            isAdmin={getAccess(row, changes[row.id]).isAdmin}
            onToggle={(isAdmin) => onSetAccess(row, { isAdmin })}
          />
        ),
    },
    ...FACT_COLUMNS,
  ];

  return (
    <Stack gap="md">
      <ListFilters
        title="Filter members"
        search={{ label: "Search members", value: words, onChange: setWords }}
        choices={[
          {
            title: "Role",
            options: ROLES.map((value) => ({ value, label: value })),
            value: role,
            initial: null,
            onChange: setRole,
          },
          {
            title: "Access",
            options: [{ value: "admin", label: "Admin" }],
            value: access,
            initial: null,
            onChange: setAccess,
          },
        ]}
        onClear={() => {
          setRole(null);
          setAccess(null);
        }}
      />
      {rows.length > 0 ? (
        <DataTable
          label="Members"
          columns={columns}
          rows={rows}
          openId={openId}
          onOpen={setOpenId}
        />
      ) : (
        <EmptyNote bordered>No one matches</EmptyNote>
      )}
      <RowDetails
        isOpen={person !== undefined}
        title={person?.name ?? ""}
        description={person?.email}
        facts={
          person
            ? [
                [
                  { label: "Role", value: person.isAdmin ? `${person.role}, admin` : person.role },
                  {
                    label: "WhatsApp",
                    value: person.whatsappNumber ? (
                      formatPhoneText(person.whatsappNumber)
                    ) : (
                      <NoValue>None yet</NoValue>
                    ),
                  },
                  { label: "Documents", value: person.documents },
                ],
                [
                  { label: "Joined", value: <ShortDate at={person.joinedAt} /> },
                  { label: "Last signed in", value: <LastSeen person={person} /> },
                ],
              ]
            : []
        }
        action={
          <Stack gap="xs">
            <Button variant="default" fullWidth>
              Change name
            </Button>
            {person && (
              <EmailChangeDialog
                key={person.id}
                currentEmail={person.email}
                onRequest={() => Promise.resolve()}
              />
            )}
          </Stack>
        }
        onPrevious={previous && (() => setOpenId(previous.id))}
        onNext={next && (() => setOpenId(next.id))}
        onClose={() => setOpenId(null)}
      />
    </Stack>
  );
};

const LastSeen = ({ person }: { person: Person }) =>
  person.lastSeenAt ? <ShortDate at={person.lastSeenAt} /> : <NoValue>Never</NoValue>;

const ShortDate = ({ at }: { at: Date }) => {
  const { timeZone } = useTimeClock();

  return formatDate(at, { timeZone });
};

type MemberControlProps = {
  person: Person;
  change: Access | null | undefined;
  onPickRole: (role: Role) => void;
  onRemove: () => void;
  onUndo: () => void;
};

const MemberControl = ({ person, change, onPickRole, onRemove, onUndo }: MemberControlProps) => {
  if (change === null) {
    return (
      <Button variant="default" size="xs" onClick={onUndo}>
        Undo
      </Button>
    );
  }

  return (
    <Group gap={8} wrap="nowrap">
      <Select
        className={classes.role}
        size="xs"
        aria-label={`Role for ${person.name}`}
        data={ROLES}
        value={getAccess(person, change).role}
        allowDeselect={false}
        onChange={(next) => next && onPickRole(next)}
      />
      {person.name !== VIEWER && (
        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label={`Remove ${person.name}`}
          onClick={onRemove}
        >
          <TrashIcon size={16} />
        </ActionIcon>
      )}
    </Group>
  );
};

type AdminControlProps = {
  person: Person;
  isAdmin: boolean;
  onToggle: (isAdmin: boolean) => void;
};

/** The viewer owns the estate, and its owner is always an admin. */
const AdminControl = ({ person, isAdmin, onToggle }: AdminControlProps) =>
  person.name === VIEWER ? (
    <Text size="xs" c="dimmed">
      Owner
    </Text>
  ) : (
    <Switch
      size="xs"
      aria-label={`Admin: ${person.name}`}
      checked={isAdmin}
      onChange={(event) => onToggle(event.currentTarget.checked)}
    />
  );

const getAccess = ({ role, isAdmin }: Person, change: Access | null | undefined): Access =>
  change ?? { role, isAdmin };

const FACT_COLUMNS: ReadonlyArray<TableColumn<Person>> = [
  {
    key: "documents",
    label: "Documents",
    isNumber: true,
    render: ({ documents }) => documents,
  },
  {
    key: "lastSeen",
    label: "Last signed in",
    minWidth: 120,
    render: (person) => <LastSeen person={person} />,
  },
];

/** The team's people once the changes are saved. */
export const applyMemberChanges = (
  people: ReadonlyArray<Person>,
  changes: MemberChanges,
): ReadonlyArray<Person> =>
  people.flatMap((person) => {
    const change = changes[person.id];

    if (change === null) {
      return [];
    }

    return [
      {
        ...person,
        ...change,
      },
    ];
  });
