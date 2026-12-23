import { useEffect, useState } from "react";

export interface MountedOnOpen {
  /** Whether to render it at all. */
  mounted: boolean;
  /** What it takes as its own `opened`. */
  opened: boolean;
}

/**
 * Mounts something that opens (a menu, a dialog) the first time it's opened, so a page with
 * hundreds of them holds none until then. It mounts closed and opens right after, as one that was
 * there all along would: it plays its entrance and gives focus back to what opened it. It stays
 * mounted from then on, so it can play its exit.
 *
 * ```tsx
 * const menu = useMountOnOpen(opened);
 * return menu.mounted && <Menu opened={menu.opened}>…</Menu>;
 * ```
 */
export function useMountOnOpen(open: boolean): MountedOnOpen {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (open) {
      // The second render is the point: what's mounted closed in the first opens in it.
      // oxlint-disable-next-line react-hooks/set-state-in-effect
      setMounted(true);
    }
  }, [open]);
  return { mounted: open || mounted, opened: open && mounted };
}
