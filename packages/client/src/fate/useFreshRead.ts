import type { CheckedRequest, ClientDefinitionOf, FateRoots, Request } from "@nkzw/fate";
import { useCallback, useEffect, useState } from "react";
import { useFateClient, useRequest } from "react-fate";
import type { createFateClient } from "react-fate/client";

/** The app's own roots, as react-fate's hooks know them, or any where no app's client is. */
type AppRoots =
  ClientDefinitionOf<ReturnType<typeof createFateClient>> extends {
    roots: infer Roots extends FateRoots;
  }
    ? Roots
    : FateRoots;

/**
 * Something of the account's that the frame draws before it's read, like the sidebar: `request`
 * read from the server once the page has loaded, and again when the tab comes back into view or
 * online, since either may have missed a live update. It never suspends or throws, so whatever draws it
 * says for itself that it's waiting or failed.
 *
 * `cached` is what fate has for it, for `useLiveView`: at first what this browser saved on an
 * earlier visit, which may be a day old. `result` is the same, but undefined until this load's read
 * is in, for a caller with something newer to show until then. `state` stays `done` when a later
 * read fails. `retry` reads it again, and resolves either way.
 */
export function useFreshRead<const R extends Request>(
  request: CheckedRequest<AppRoots, R>,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const fate = useFateClient();
  const [state, setState] = useState<"waiting" | "done" | "failed">("waiting");
  const cached = useRequest(request, { mode: "cache-only" });
  const retry = useCallback(
    () =>
      fate.request(request, { mode: "network-only" }).then(
        () => setState("done"),
        () => setState((current) => (current === "done" ? current : "failed")),
      ),
    [fate, request],
  );
  useEffect(() => {
    if (!enabled) {
      return;
    }
    void retry();
    const refresh = () => {
      if (document.visibilityState === "visible") {
        void retry();
      }
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [retry, enabled]);
  return { cached, result: state === "done" ? cached : undefined, state, retry };
}
