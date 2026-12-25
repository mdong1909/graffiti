import { PersonProfile } from "@graffiti/shell/people/PersonProfile.tsx";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ISSUE_STATUS_NAMES } from "@graffiti/ui/issues/IssueStatusPicker";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { UsersThreeIcon } from "@phosphor-icons/react";

import { PEOPLE } from "../../estate/settings/people";
import { EstateFeed } from "../feed/parts/estate-feed";
import { ISSUES } from "../issues/parts/estate-issues";
import { IssueDue } from "../issues/parts/issue-rows";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "A person",
  summary:
    "Gravity’s profile for one estate: role and how to reach them at the side, then their open issues and what they did.",
  tradeOff: "People edit their own profile in their settings, not here.",
  status: "mirror",
  order: 2,
};

export const Sketch = () =>
  PERSON && (
    <PersonProfile
      name={PERSON.name}
      role={PERSON.role}
      isAdmin={PERSON.isAdmin}
      email={PERSON.email}
      whatsappNumber={PERSON.whatsappNumber}
      joinedAt={PERSON.joinedAt.getTime()}
      actions={[
        {
          label: "Manage members",
          icon: UsersThreeIcon,
          group: "other",
          href: "/tools/settings",
        },
      ]}
    >
      <Section title="Open issues">
        {OPEN_ISSUES.length === 0 ? (
          <EmptyNote bordered>No open issues</EmptyNote>
        ) : (
          <RowList bordered>
            {OPEN_ISSUES.map((issue) => (
              <ListRow
                key={issue.number}
                href="/tools/issues/issues"
                title={issue.title}
                summary={`#${issue.number} · ${ISSUE_STATUS_NAMES[issue.status]}`}
                status={issue.dueOn === "" ? undefined : <IssueDue issue={issue} />}
              />
            ))}
          </RowList>
        )}
      </Section>
      <Section title="Activity">
        <EstateFeed actorName={PERSON.name} />
      </Section>
    </PersonProfile>
  );

const PERSON = PEOPLE.find(({ name }) => name === "Casey Example");

const OPEN_ISSUES = ISSUES.filter(
  ({ owner, status }) => owner === PERSON?.name && status !== "DONE",
);
