import "../src/app.css";
import { AppProvider } from "@graffiti/ui/AppProvider";
import type { ReactNode } from "react";

import { DesignShell } from "../src/components/design-shell";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <AppProvider>
      <DesignShell>{children}</DesignShell>
    </AppProvider>
  );
}
