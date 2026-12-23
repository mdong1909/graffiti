import { Paper } from "@mantine/core";
import type { ReactNode } from "react";

import { ContextMenu } from "./ContextMenu.tsx";
import { ReferenceLengthProvider } from "./ReferenceLengthProvider.tsx";

import classes from "./ReferenceEmbed.module.css";

/**
 * A reference drawn as a card in the flow of a document, where it stands alone on its line: the
 * hover card's contents (`ReferenceCard`, or a person's or team's card) in a bordered panel, as
 * wide as a hover card. Right-clicking it offers Open in new tab and Copy link for `href`, or
 * `actions` in their place (an editor's, which list those among their own), then any menu
 * around it.
 */
export function ReferenceEmbed({
  href,
  selected = false,
  actions,
  children,
}: {
  /** Where the reference goes, for the menu's link items. */
  href?: string | undefined;
  /** Picked in an editor: drawn with a ring. */
  selected?: boolean | undefined;
  /** The right-click menu's items, as `Menu.Item`s, in place of the link's. */
  actions?: (() => ReactNode) | undefined;
  children: ReactNode;
}) {
  return (
    <ContextMenu href={href} items={actions ?? noItems} linkItems={!actions}>
      <Paper
        withBorder
        radius="md"
        p="md"
        className={classes.embed}
        data-selected={selected || undefined}
      >
        <ReferenceLengthProvider length="compact">{children}</ReferenceLengthProvider>
      </Paper>
    </ContextMenu>
  );
}

function noItems(): ReactNode {
  return null;
}
