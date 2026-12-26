import type { FieldType } from "@graffiti/shared/records/enums.ts";
import { AutomaticTag } from "@graffiti/ui/signing/FieldsPanel";
import { clsx } from "clsx";

import { FIELD_KINDS } from "../field-kinds";

import classes from "./envelope-canvas.module.css";

type EnvelopeCanvasPendingFieldMenuProps = {
  onSelectType: (type: FieldType) => void;
};

export const EnvelopeCanvasPendingFieldMenu = ({
  onSelectType,
}: EnvelopeCanvasPendingFieldMenuProps) => {
  return (
    <div className={clsx(classes.pendingMenu, classes.pendingFieldMenu)}>
      {FIELD_KINDS.map((field) => (
        <button
          key={field.type}
          type="button"
          onClick={() => onSelectType(field.type)}
          className={classes.pendingMenuButton}
        >
          {field.name} {field.isAutomatic && <AutomaticTag />}
        </button>
      ))}
    </div>
  );
};
