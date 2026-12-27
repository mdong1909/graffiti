import { Notice } from "@graffiti/ui/Notice";
import { EmailChangeDialog } from "@graffiti/ui/people/EmailChangeDialog";
import { Section } from "@graffiti/ui/Section";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { LockSimpleIcon, SignInIcon, UserIcon } from "@phosphor-icons/react";
import { useFateClient, useRefetch, useView } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AvatarRow } from "~/client/account/avatar-image";
import { NameRow, SignatureRow, WhatsappRow } from "~/client/account/profile-rows";
import { AccessRows, SecurityRows } from "~/client/account/security-rows";
import { ViewerProfileView } from "~/client/account/views";
import { useSession } from "~/client/auth/session";
import { AppFatePage } from "~/client/fate/app-fate-page";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { YourSettingsPage } from "~/client/settings/settings-page";
import { TeamEmailUsage } from "~/client/team/team-email-usage";
import { TeamInvitations } from "~/client/team/team-invitations";
import {
  ownSettingsPageRequests,
  TeamEmailView,
  viewerTeamEmailRequest,
} from "~/client/team/views";

import type { Props } from "./index.server";

export const prefetch = ownSettingsPageRequests.prefetch();

export default function SettingsPage({
  userId,
  hasPassword,
  passwordChangedAt,
  emailChange,
  ...page
}: Props) {
  const { user } = useSession();
  const fate = useFateClient();

  return (
    <AppFatePage {...page} record={userId}>
      {(mode) => (
        <YourSettingsPage>
          <TeamInvitations />
          {emailChange === null && (
            <Notice tone="warning" title="This email change link is unavailable">
              Sign in with the account that requested the change, or ask an admin to send a new
              link.
            </Notice>
          )}

          <Section id="profile" title="Profile" icon={UserIcon} card>
            <AvatarRow />
            <NameRow />
            <SettingsRow
              label="Email"
              description="To change your sign-in email, ask an admin to send a link to the new address."
              actions={
                emailChange && (
                  <EmailChangeDialog
                    defaultOpened
                    newEmail={emailChange.email}
                    currentEmail={user.email}
                    onConfirm={async (currentCode) => {
                      await unwrapMutation(
                        fate.mutations.viewer.confirmEmailChange({
                          input: { ...emailChange, currentCode },
                          view: ViewerProfileView,
                        }),
                      );
                      window.location.replace("/settings#profile");
                    }}
                  />
                )
              }
              value={user.email}
            />
            <WhatsappRow />
            <SignatureRow />
          </Section>

          <ViewerTeamEmail mode={mode} />

          <Section id="security" title="Security" icon={LockSimpleIcon} card>
            <SecurityRows hasPassword={hasPassword} passwordChangedAt={passwordChangedAt} />
          </Section>

          <Section id="access" title="Signed in" icon={SignInIcon} card>
            <AccessRows />
          </Section>
        </YourSettingsPage>
      )}
    </AppFatePage>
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
