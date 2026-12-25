import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import type { EntityPageAction } from "@graffiti/shell/layouts/EntityPageActions.tsx";
import { PersonProfile } from "@graffiti/shell/people/PersonProfile.tsx";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ISSUE_STATUS_NAMES } from "@graffiti/ui/issues/IssueStatusPicker";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { PencilSimpleIcon, UsersThreeIcon } from "@phosphor-icons/react";

import { useSession } from "../../client/auth/session";
import { useCurrentTeam } from "../../client/team/team-provider";
import { ESTATE_SETTINGS_PATH } from "../../shared/estate-settings";
import { FeedList } from "../feed/feed-list";
import type { FeedEventRow } from "../feed/views";
import { DueNote } from "../issues/due-note";
import { formatIssuePath } from "../issues/paths";
import type { PersonProfileRow } from "./views";

type PersonPageProps = {
  person: PersonProfileRow;
  /** What they did, the latest first. */
  events: ReadonlyArray<FeedEventRow>;
  /** Loads the events before these; null once there are none. */
  loadMore: (() => Promise<void>) | null;
};

export const PersonPage = ({ person, events, loadMore }: PersonPageProps) => {
  const { user } = useSession();
  const { access } = useCurrentTeam();
  const { name, avatarImageId, role, isAdmin, email, whatsappNumber, joinedAt, openIssues } =
    person;

  const actions: Array<EntityPageAction> = [];

  if (Number(person.id) === user.id) {
    actions.push({
      label: "Edit profile",
      icon: PencilSimpleIcon,
      group: "primary",
      href: "/settings",
    });
  }

  if (hasPermission(access, "people.manage")) {
    actions.push({
      label: "Manage members",
      icon: UsersThreeIcon,
      group: "other",
      href: `${ESTATE_SETTINGS_PATH}#members`,
    });
  }

  return (
    <PersonProfile
      name={name}
      src={formatAvatarUrl(avatarImageId)}
      role={TEAM_MEMBER_ROLE_MAP[role]}
      isAdmin={isAdmin}
      email={email}
      whatsappNumber={whatsappNumber}
      joinedAt={joinedAt}
      actions={actions}
    >
      {hasPermission(access, "issues.view") && (
        <Section title="Open issues">
          <OpenIssues issues={openIssues} />
        </Section>
      )}
      {hasPermission(access, "feed.view") && (
        <Section title="Activity">
          <FeedList events={events} loadMore={loadMore} />
        </Section>
      )}
    </PersonProfile>
  );
};

const OpenIssues = ({ issues }: { issues: PersonProfileRow["openIssues"] }) =>
  issues.length === 0 ? (
    <EmptyNote bordered>No open issues</EmptyNote>
  ) : (
    <RowList bordered>
      {issues.map(({ id, number, title, status, dueOn, isOverdue }) => (
        <ListRow
          key={id}
          href={formatIssuePath(number)}
          title={title}
          summary={`#${number} · ${ISSUE_STATUS_NAMES[status]}`}
          status={dueOn ? <DueNote dueOn={dueOn} isOverdue={isOverdue} /> : undefined}
        />
      ))}
    </RowList>
  );
