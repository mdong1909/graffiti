import type { FieldType } from "@graffiti/shared/records/enums.ts";
import { cn } from "@graffiti/ui/lib/utils";

import { fieldButtonList } from "../envelope-editor-fields-drag-drop";

import classes from "./envelope-canvas.module.css";

type EnvelopeCanvasPendingFieldMenuProps = {
  onSelectType: (type: FieldType) => void;
};

export const EnvelopeCanvasPendingFieldMenu = ({
  onSelectType,
}: EnvelopeCanvasPendingFieldMenuProps) => {
  return (
    <div className={cn(classes.pendingMenu, classes.pendingFieldMenu)}>
      {fieldButtonList.map((field) => (
        <button
          key={field.type}
          type="button"
          onClick={() => onSelectType(field.type)}
          className={classes.pendingMenuButton}
        >
          {field.name}
        </button>
      ))}
    </div>
  );
};
