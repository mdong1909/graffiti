import { createContext, useContext } from "react";
import type { ReactNode } from "react";

import { AnchorActionsContext } from "./anchorActions.ts";
import { ContextMenu } from "./ContextMenu.tsx";
import { anchorCopyAction } from "./sectionAnchor.ts";

/** The anchor the `AnchorMenu` around this one copies, so a heading inside doesn't add it twice. */
const Copied = createContext<string | undefined>(undefined);

/**
 * A right-click menu with Copy link to section, and anything the app adds with `AnchorActions`,
 * for what an anchor names: a section's whole area, or a heading on its own (`AnchorHeading` wraps
 * itself in one). Inside a menu that already copies the same anchor, it adds nothing.
 */
export function AnchorMenu({
  anchor,
  label,
  children,
}: {
  anchor: string;
  /** What the anchor names, labeling its item when it follows an inner surface's. */
  label?: string | undefined;
  children: ReactNode;
}) {
  const copied = useContext(Copied);
  const more = useContext(AnchorActionsContext);
  if (copied === anchor) {
    return children;
  }
  return (
    <Copied value={anchor}>
      <ContextMenu
        label={label}
        actions={() => [
          anchorCopyAction(anchor, window.location.href),
          ...(more?.(anchor, label) ?? []),
        ]}
      >
        {children}
      </ContextMenu>
    </Copied>
  );
}
