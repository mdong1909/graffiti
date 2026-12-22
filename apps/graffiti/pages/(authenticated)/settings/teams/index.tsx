import { Section, Sections } from "@graffiti/ui/primitives/section";
import { useRefetch } from "react-fate";

import { AppFatePage } from "~/client/fate/app-fate-page";
import { SettingsHeader } from "~/client/settings/settings-header";
import { TeamCreateDialog } from "~/client/team/team-create-dialog";
import { TeamInvitations } from "~/client/team/team-invitations";
import { UserTeamsTable, useUserTeamsRequest } from "~/client/team/user-teams-table";

import type { Props } from "./index.server";

export default function TeamsSettingsPage({ userId, ...page }: Props) {
  return (
    <AppFatePage {...page} record={userId}>
      {() => <TeamsSettingsContent />}
    </AppFatePage>
  );
}

const TeamsSettingsContent = () => {
  const refetchTeams = useRefetch(useUserTeamsRequest());

  return (
    <div>
      <SettingsHeader
        title="Teams"
        subtitle="Manage all teams you are currently a member of."
        hideDivider
      >
        <TeamCreateDialog
          onCreated={async () => {
            await refetchTeams();
          }}
        />
      </SettingsHeader>

      <Sections>
        <Section>
          <UserTeamsTable />
        </Section>

        <TeamInvitations />
      </Sections>
    </div>
  );
};
