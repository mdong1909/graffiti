import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";

import { AppFatePage } from "~/client/fate/app-fate-page";
import { SettingsHeader } from "~/client/settings/settings-header";
import { TeamInvitations } from "~/client/team/team-invitations";
import { UserTeamsTable } from "~/client/team/user-teams-table";

import type { Props } from "./index.server";

export default function TeamsSettingsPage({ userId, ...page }: Props) {
  return (
    <AppFatePage {...page} record={userId}>
      {() => <TeamsSettingsContent />}
    </AppFatePage>
  );
}

const TeamsSettingsContent = () => (
  <div>
    <SettingsHeader title="Teams" subtitle="The teams you are a member of." hideDivider />

    <Sections>
      <Section>
        <UserTeamsTable />
      </Section>

      <TeamInvitations />
    </Sections>
  </div>
);
