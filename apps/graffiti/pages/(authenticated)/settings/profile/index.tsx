import { useSession } from '@graffiti/lib/client-only/providers/session';
import { isPersonalLayout } from '@graffiti/lib/utils/organisations';
import { AnimateGenericFadeInOut } from '@graffiti/ui/components/animate/animate-generic-fade-in-out';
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

      <AvatarImageForm className="mb-8 max-w-xl" />
      <ProfileForm className="mb-8 max-w-xl" />

      <div className="max-w-xl space-y-8">
        <AppFatePage {...page} record={userId} preview={null}>
          {(mode) => <ViewerTeamEmail mode={mode} />}
        </AppFatePage>

        <AccountDeleteDialog />
      </div>
    </div>
  );
}

const ViewerTeamEmail = ({ mode }: { mode: FatePageMode }) => {
  const { organisations, user } = useSession();

  const request = viewerTeamEmailRequest();

  const { viewerTeamEmail } = usePageRequest(request, { mode });
  const refetch = useRefetch(request);

  const teamEmail = useView(TeamEmailView, viewerTeamEmail);

  const isPersonalLayoutMode = isPersonalLayout(organisations);

  return (
    <AnimatePresence>
      {(!isPersonalLayoutMode || user.email !== teamEmail?.email) && teamEmail && (
        <AnimateGenericFadeInOut>
          <TeamEmailUsage teamEmail={teamEmail} onRevoked={() => void refetch()} />
        </AnimateGenericFadeInOut>
      )}
    </AnimatePresence>
  );
};
