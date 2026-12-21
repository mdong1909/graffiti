import { extractCookieFromDocument } from '@graffiti/lib/client-only/cookies';
import { PREFERRED_TEAM_URL_COOKIE } from '@graffiti/lib/constants/cookies';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';

import { UnifiedSettingsLayout } from '../../../src/components/general/unified-settings-layout';

export default function SettingsLayout({ children }: { children: ReactNode }) {
  const [preferredTeamUrl, setPreferredTeamUrl] = useState<string | null>(null);

  // The cookie is not HttpOnly, and a layout has no loader, so it is read after mount rather than
  // during SSR to avoid a hydration mismatch.
  useEffect(() => {
    setPreferredTeamUrl(extractCookieFromDocument(PREFERRED_TEAM_URL_COOKIE));
  }, []);

  return (
    <UnifiedSettingsLayout activeScope="account" preferredTeamUrl={preferredTeamUrl}>
      {children}
    </UnifiedSettingsLayout>
  );
}
