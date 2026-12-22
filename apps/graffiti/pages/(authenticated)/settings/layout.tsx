import type { ReactNode } from "react";

import { UnifiedSettingsLayout } from "../../../src/client/settings/unified-settings-layout";

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <UnifiedSettingsLayout>{children}</UnifiedSettingsLayout>;
}
