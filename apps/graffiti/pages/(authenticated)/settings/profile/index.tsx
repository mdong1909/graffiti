import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { AnimatePresence } from "framer-motion";
import { useRefetch, useView } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AnimateGenericFadeInOut } from "~/client/ui/animate-generic-fade-in-out";

import { AvatarImageForm } from "../../../../src/client/account/avatar-image";
import { ProfileForm } from "../../../../src/client/account/profile";
import { AppFatePage } from "../../../../src/client/fate/app-fate-page";
import { SettingsHeader } from "../../../../src/client/settings/settings-header";
import { TeamEmailUsage } from "../../../../src/client/team/team-email-usage";
import { TeamEmailView, viewerTeamEmailRequest } from "../../../../src/client/team/views";
import type { Props } from "./index.server";

export default function SettingsProfile({ userId, ...page }: Props) {
  return (
    <div>
      <SettingsHeader title="Profile" subtitle="Here you can edit your personal details." />

      <Sections maw="36rem">
        <Section title="Details">
          <AvatarImageForm />
          <ProfileForm />
        </Section>

        <AppFatePage {...page} record={userId} preview={null}>
          {(mode) => <ViewerTeamEmail mode={mode} />}
        </AppFatePage>
      </Sections>
    </div>
  );
}

const ViewerTeamEmail = ({ mode }: { mode: FatePageMode }) => {
  const request = viewerTeamEmailRequest();

  const { viewerTeamEmail } = usePageRequest(request, { mode });
  const refetch = useRefetch(request);

  const teamEmail = useView(TeamEmailView, viewerTeamEmail);

  return (
    <AnimatePresence>
      {teamEmail && (
        <AnimateGenericFadeInOut>
          <Section title="Team email" card>
            <TeamEmailUsage teamEmail={teamEmail} onRevoked={() => void refetch()} />
          </Section>
        </AnimateGenericFadeInOut>
      )}
    </AnimatePresence>
  );
};
