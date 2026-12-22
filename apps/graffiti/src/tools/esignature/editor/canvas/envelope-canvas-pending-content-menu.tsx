import { cn } from "@graffiti/ui/lib/utils";

import type { ContentDragDropItem } from "../envelope-editor-content-drag-drop";

import classes from "./envelope-canvas.module.css";

type EnvelopeCanvasPendingContentMenuProps = {
  items: Array<ContentDragDropItem>;

  onSelectItem: (item: ContentDragDropItem) => void;
};

export const EnvelopeCanvasPendingContentMenu = ({
  items,
  onSelectItem,
}: EnvelopeCanvasPendingContentMenuProps) => {
  return (
    <div className={cn(classes.pendingMenu, classes.pendingContentMenu)}>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onSelectItem(item)}
          className={classes.pendingMenuButton}
        >
          <item.icon size={14} />
          {item.name}
        </button>
      ))}
    </div>
  );
};
