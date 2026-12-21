import type { ReactNode } from 'react';

import { usePreferredTeamUrl } from '../../../../../src/client/use-preferred-team-url';
import { UnifiedSettingsLayout } from '../../../../../src/components/general/unified-settings-layout';

export default function OrganisationSettingsLayout({ children }: { children: ReactNode }) {
  const preferredTeamUrl = usePreferredTeamUrl();

  return (
    <UnifiedSettingsLayout activeScope="organisation" preferredTeamUrl={preferredTeamUrl}>
      {children}
    </UnifiedSettingsLayout>
  );
}
