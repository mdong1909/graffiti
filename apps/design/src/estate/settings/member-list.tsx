import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { ActionIcon, Avatar, Button, Group, Select, Text } from "@mantine/core";
import { TrashIcon } from "@phosphor-icons/react";

import type { Person, Role } from "./people";
import { ROLES, VIEWER } from "./people";

import classes from "./member-list.module.css";

/** What's been changed but not saved, by person: their new role, or null to remove them. */
export type MemberChanges = Readonly<Record<string, Role | null>>;

type MemberListProps = {
  people: ReadonlyArray<Person>;
  changes: MemberChanges;
  onChange: (changes: MemberChanges) => void;
};

/** The team's people. A new role or a removal waits here until the page is saved. */
export const MemberList = ({ people, changes, onChange }: MemberListProps) => {
  const onUndo = (id: string) =>
    onChange(Object.fromEntries(Object.entries(changes).filter(([key]) => key !== id)));

  const onPickRole = (person: Person, role: Role) =>
    role === person.role
      ? onUndo(person.id)
      : onChange({
          ...changes,
          [person.id]: role,
        });

  return (
    <RowList bordered>
      {people.map((person) => {
        const change = changes[person.id];
        const isRemoved = change === null;

        return (
          <ListRow
            key={person.id}
            dim={isRemoved}
            mark={<Avatar name={person.name} color="initials" size={28} />}
            title={person.name}
            summary={isRemoved ? "Removed when you save" : person.email}
            end={
              <MemberControl
                person={person}
                change={change}
                onPickRole={(role) => onPickRole(person, role)}
                onRemove={() =>
                  onChange({
                    ...changes,
                    [person.id]: null,
                  })
                }
                onUndo={() => onUndo(person.id)}
              />
            }
          />
        );
      })}
    </RowList>
  );
};

type MemberControlProps = {
  person: Person;
  change: Role | null | undefined;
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

  if (person.name === VIEWER) {
    return (
      <Text size="xs" c="dimmed">
        {person.role}
      </Text>
    );
  }

  return (
    <Group gap={8} wrap="nowrap">
      {" "}
      <Select
        className={classes.role}
        size="xs"
        aria-label={`Role for ${person.name}`}
        data={ROLES}
        value={change ?? person.role}
        allowDeselect={false}
        onChange={(next) => next && onPickRole(next)}
      />
      <ActionIcon
        variant="subtle"
        color="gray"
        aria-label={`Remove ${person.name}`}
        onClick={onRemove}
      >
        <TrashIcon size={16} />
      </ActionIcon>
    </Group>
  );
};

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
        role: change ?? person.role,
      },
    ];
  });
