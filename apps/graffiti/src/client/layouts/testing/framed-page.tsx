import { SharedContext } from "@void/react";
import type { ReactNode } from "react";
import { vi } from "vite-plus/test";

import { useSession } from "../../auth/session";
import { AppFrame } from "../app-frame";

/** Around a page drawn in a browser test: the app's header, sidebar and phone tabs. It needs a session and a router. */
export const FramedPage = ({ children }: { children: ReactNode }) => {
  const { team } = useSession();

  return (
    <SharedContext value={SHARED}>
      <AppFrame team={team} banners={null}>
        {children}
      </AppFrame>
    </SharedContext>
  );
};

/** Keeps the frame from downloading every tool's page once the browser is idle. */
export const skipToolDownloads = () => vi.stubGlobal("requestIdleCallback", () => 0);

const SHARED = { isSidebarExpanded: true };
