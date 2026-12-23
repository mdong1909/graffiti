import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { ActionIcon, Avatar, Button, Group, Select, Text } from "@mantine/core";
import { TrashIcon } from "@phosphor-icons/react";

import { useSession } from "~/client/auth/session";

import type { MemberChanges } from "./team-settings-form";

import classes from "./team-member-list.module.css";

export type TeamMemberItem = {
  id: string;
  userId: number;
  teamRole: TeamMemberRole;
  email: string;
  name: string | null;
  avatarImageId: string | null;
};

type TeamMemberListProps = {
  members: ReadonlyArray<TeamMemberItem>;
  ownerUserId: number;
  changes: MemberChanges;
  onChange: (changes: MemberChanges) => void;
};

/** The team's people. A new role or a removal waits here until the page is saved. */
export const TeamMemberList = ({
  members,
  ownerUserId,
  changes,
  onChange,
}: TeamMemberListProps) => {
  const { user } = useSession();

  const onUndo = (id: string) =>
    onChange(Object.fromEntries(Object.entries(changes).filter(([key]) => key !== id)));

  const onSet = (id: string, change: TeamMemberRole | null) =>
    onChange({
      ...changes,
      [id]: change,
    });

  return (
    <RowList bordered data-testid="team-members-list">
      {members.map((member) => {
        const change = changes[member.id];
        const isRemoved = change === null;

        return (
          <ListRow
            key={member.id}
            dim={isRemoved}
            mark={
              <Avatar size={28} src={formatAvatarUrl(member.avatarImageId)}>
                {member.name
                  ? extractInitials(member.name)
                  : member.email.slice(0, 1).toUpperCase()}
              </Avatar>
            }
            title={member.name || member.email}
            summary={isRemoved ? "Removed when you save" : member.name ? member.email : undefined}
            end={
              <MemberControl
                member={member}
                change={change}
                fixedRole={getFixedRole(member, ownerUserId, user.id)}
                onPickRole={(role) =>
                  role === member.teamRole ? onUndo(member.id) : onSet(member.id, role)
                }
                onRemove={() => onSet(member.id, null)}
                onUndo={() => onUndo(member.id)}
              />
            }
          />
        );
      })}
    </RowList>
  );
};

type MemberControlProps = {
  member: TeamMemberItem;
  change: TeamMemberRole | null | undefined;
  fixedRole: string | null;
  onPickRole: (role: TeamMemberRole) => void;
  onRemove: () => void;
  onUndo: () => void;
};

const MemberControl = ({
  member,
  change,
  fixedRole,
  onPickRole,
  onRemove,
  onUndo,
}: MemberControlProps) => {
  const name = member.name || member.email;

  if (fixedRole) {
    return (
      <Text size="xs" c="dimmed">
        {fixedRole}
      </Text>
    );
  }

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
        value={change ?? member.teamRole}
        allowDeselect={false}
        onChange={(next) => next && onPickRole(next)}
      />
      <ActionIcon variant="subtle" color="gray" aria-label={`Remove ${name}`} onClick={onRemove}>
        <TrashIcon size={16} />
      </ActionIcon>
    </Group>
  );
};

/** What to say for someone who can't be changed here: the owner, and yourself, who'd lock yourself out. */
const getFixedRole = (member: TeamMemberItem, ownerUserId: number, viewerId: number) => {
  if (member.userId === ownerUserId) {
    return "Owner";
  }

  return member.userId === viewerId ? TEAM_MEMBER_ROLE_MAP[member.teamRole] : null;
};

const ROLE_OPTIONS = Object.values(TeamMemberRole).map((role) => ({
  value: role,
  label: TEAM_MEMBER_ROLE_MAP[role],
}));
