import { Section } from "@graffiti/ui/Section";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { LockSimpleIcon, SignInIcon, UserIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { useRefetch, useView } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AvatarRow } from "~/client/account/avatar-image";
import { NameRow, SignatureRow } from "~/client/account/profile-rows";
import { AccessRows, SecurityRows } from "~/client/account/security-rows";
import { useSession } from "~/client/auth/session";
import { AppFatePage } from "~/client/fate/app-fate-page";
import { YourSettingsPage } from "~/client/settings/settings-page";
import { TeamEmailUsage } from "~/client/team/team-email-usage";
import { TeamInvitations } from "~/client/team/team-invitations";
import { UserTeamsTable } from "~/client/team/user-teams-table";
import { TeamEmailView, viewerTeamEmailRequest } from "~/client/team/views";

import type { Props } from "./index.server";

export default function SettingsPage({ userId, hasPassword, passwordChangedAt, ...page }: Props) {
  const { user } = useSession();

  return (
    <YourSettingsPage>
      <Section id="profile" title="Profile" icon={UserIcon} card>
        <AvatarRow />
        <NameRow />
        <SettingsRow
          label="Email"
          description="You sign in with it. It can’t be changed here."
          value={user.email}
        />
        <SignatureRow />
      </Section>

      <Section id="teams" title="Teams" icon={UsersThreeIcon}>
        <AppFatePage {...page} record={userId}>
          {(mode) => (
            <>
              <TeamInvitations />
              <UserTeamsTable />
              <ViewerTeamEmail mode={mode} />
            </>
          )}
        </AppFatePage>
      </Section>

      <Section id="security" title="Security" icon={LockSimpleIcon} card>
        <SecurityRows hasPassword={hasPassword} passwordChangedAt={passwordChangedAt} />
      </Section>

      <Section id="access" title="Signed in" icon={SignInIcon} card>
        <AccessRows />
      </Section>
    </YourSettingsPage>
  );
}

const ViewerTeamEmail = ({ mode }: { mode: FatePageMode }) => {
  const request = viewerTeamEmailRequest();

  const { viewerTeamEmail } = usePageRequest(request, { mode });
  const refetch = useRefetch(request);

  const teamEmail = useView(TeamEmailView, viewerTeamEmail);

  return (
    teamEmail && (
      <Section card>
        <TeamEmailUsage teamEmail={teamEmail} onRevoked={() => void refetch()} />
      </Section>
    )
  );
};
