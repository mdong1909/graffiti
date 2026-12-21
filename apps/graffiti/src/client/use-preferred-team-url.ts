import { extractCookieFromDocument } from '@graffiti/lib/client-only/cookies';
import { PREFERRED_TEAM_URL_COOKIE } from '@graffiti/lib/constants/cookies';
import { useEffect, useState } from 'react';

/**
 * The team URL the browser last visited. The cookie is readable from the document, and a layout has no
 * loader, so it is read after hydration to avoid a server/client mismatch.
 */
export const usePreferredTeamUrl = () => {
  const [preferredTeamUrl, setPreferredTeamUrl] = useState<string | null>(null);

  useEffect(() => {
    setPreferredTeamUrl(extractCookieFromDocument(PREFERRED_TEAM_URL_COOKIE));
  }, []);

  return preferredTeamUrl;
};
