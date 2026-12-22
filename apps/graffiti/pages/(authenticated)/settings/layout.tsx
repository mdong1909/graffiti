import { extractCookieFromDocument } from "@graffiti/client/cookies.ts";
import { useIsMounted } from "@graffiti/client/hooks/use-is-mounted.ts";
import { PREFERRED_TEAM_URL_COOKIE } from "@graffiti/shared/constants/cookies.ts";
import type { ReactNode } from "react";

import { UnifiedSettingsLayout } from "../../../src/components/general/unified-settings-layout";

export default function SettingsLayout({ children }: { children: ReactNode }) {
  const isMounted = useIsMounted();

  // The cookie is not HttpOnly, and a layout has no loader, so it is read only once hydrated
  // rather than during SSR to avoid a hydration mismatch.
  const preferredTeamUrl = isMounted ? extractCookieFromDocument(PREFERRED_TEAM_URL_COOKIE) : null;

  return (
    <UnifiedSettingsLayout activeScope="account" preferredTeamUrl={preferredTeamUrl}>
      {children}
    </UnifiedSettingsLayout>
  );
}
