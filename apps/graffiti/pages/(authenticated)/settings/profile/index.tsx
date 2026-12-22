import { useSession } from '@graffiti/lib/client-only/providers/session';
import { isPersonalLayout } from '@graffiti/lib/utils/teams';
import { AnimateGenericFadeInOut } from '@graffiti/ui/components/animate/animate-generic-fade-in-out';
import { Section, Sections } from '@graffiti/ui/primitives/section';
import { AnimatePresence } from 'framer-motion';
import { useRefetch, useView } from 'react-fate';
import type { FatePageMode } from 'void-fate/react';
import { usePageRequest } from 'void-fate/react';

import { AppFatePage } from '../../../../src/client/fate/app-fate-page';
import { TeamEmailView, viewerTeamEmailRequest } from '../../../../src/client/team/views';
import { AccountDeleteDialog } from '../../../../src/components/dialogs/account-delete-dialog';
import { AvatarImageForm } from '../../../../src/components/forms/avatar-image';
import { ProfileForm } from '../../../../src/components/forms/profile';
import { SettingsHeader } from '../../../../src/components/general/settings-header';
import { TeamEmailUsage } from '../../../../src/components/general/teams/team-email-usage';

import type { Props } from './index.server';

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

        <Section title="Account" card>
          <AccountDeleteDialog />
        </Section>
      </Sections>
    </div>
  );
}

const ViewerTeamEmail = ({ mode }: { mode: FatePageMode }) => {
  const { teams, user } = useSession();

  const request = viewerTeamEmailRequest();

  const { viewerTeamEmail } = usePageRequest(request, { mode });
  const refetch = useRefetch(request);

  const teamEmail = useView(TeamEmailView, viewerTeamEmail);

  const isPersonalLayoutMode = isPersonalLayout(teams);

  return (
    <AnimatePresence>
      {(!isPersonalLayoutMode || user.email !== teamEmail?.email) && teamEmail && (
        <AnimateGenericFadeInOut>
          <Section title="Team email" card>
            <TeamEmailUsage teamEmail={teamEmail} onRevoked={() => void refetch()} />
          </Section>
        </AnimateGenericFadeInOut>
      )}
    </AnimatePresence>
  );
};
