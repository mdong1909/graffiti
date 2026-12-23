import type { ReactNode } from "react";

/**
 * An area where the browser's own right-click menu must win over any `ContextMenu` around it: a
 * terminal, an embedded browser that forwards right-clicks to its page, a canvas with a menu of
 * its own. It takes no room. An element that can't be wrapped can carry `data-native-menu`
 * itself instead.
 */
export function NativeMenu({ children }: { children: ReactNode }) {
  return (
    <div data-native-menu="" style={{ display: "contents" }}>
      {children}
    </div>
  );
}
