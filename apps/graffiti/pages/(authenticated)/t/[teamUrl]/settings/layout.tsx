import type { ReactNode } from "react";

import { UnifiedSettingsLayout } from "../../../../../src/components/general/unified-settings-layout";

export default function TeamSettingsLayout({ children }: { children: ReactNode }) {
  return <UnifiedSettingsLayout activeScope="team">{children}</UnifiedSettingsLayout>;
}
