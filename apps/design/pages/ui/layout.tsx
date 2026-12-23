import type { ReactNode } from "react";

import { DesignLanguageProviders } from "../../src/design-language/providers";
import { PlaygroundLayout } from "../../src/reference/PlaygroundLayout";

export default function DesignLanguageLayout({ children }: { children: ReactNode }) {
  return (
    <DesignLanguageProviders>
      <PlaygroundLayout>{children}</PlaygroundLayout>
    </DesignLanguageProviders>
  );
}
