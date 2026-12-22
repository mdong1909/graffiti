import { useLatestRef } from "@graffiti/lib/client-only/hooks/use-latest-ref";
import { createContext, useCallback, useContext, useState } from "react";
import type { ReactNode } from "react";

const EnvelopeScreenRefreshContext = createContext<() => Promise<void>>(async () => undefined);

const EnvelopeScreenRefreshCountContext = createContext(0);

/**
 * How the screen reloads what it shows after an envelope write from one of its dialogs: the documents list its page,
 * the document page its envelope. tRPC reloaded every query after any mutation; fate reloads only what is asked.
 */
export const EnvelopeScreenRefreshProvider = <Result,>({
  refresh,
  children,
}: {
  refresh: () => Promise<Result>;
  children: ReactNode;
}) => {
  const [refreshCount, setRefreshCount] = useState(0);

  // A dialog keeps the callback it opened with. Read late, it reloads what the screen shows once the write is done,
  // not a filter or page the user has left since.
  const refreshRef = useLatestRef(refresh);

  const refreshScreen = useCallback(async () => {
    await refreshRef.current();

    setRefreshCount((count) => count + 1);
  }, [refreshRef]);

  return (
    <EnvelopeScreenRefreshContext.Provider value={refreshScreen}>
      <EnvelopeScreenRefreshCountContext.Provider value={refreshCount}>
        {children}
      </EnvelopeScreenRefreshCountContext.Provider>
    </EnvelopeScreenRefreshContext.Provider>
  );
};

export const useEnvelopeScreenRefresh = () => useContext(EnvelopeScreenRefreshContext);

/**
 * Goes up after every screen refresh, for a part of the screen that loads outside the screen's own request (the
 * document page's recent activity) and must reload with it.
 */
export const useEnvelopeScreenRefreshCount = () => useContext(EnvelopeScreenRefreshCountContext);
