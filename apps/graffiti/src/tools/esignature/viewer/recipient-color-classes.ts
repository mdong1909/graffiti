import type { TRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import {
  getRecipientCanvasColors,
  resolveRecipientColor,
} from "@graffiti/shared/recipient-colors.ts";
import { clsx } from "clsx";

import classes from "./recipient-colors.module.css";

/**
 * `base*Ring*`/`baseTextHover` hold colour strings for the canvas; the rest are class names that draw the part
 * in the recipient's colour. Kept apart from `recipient-colors.ts`, which server code imports and so can't
 * pull in a CSS module.
 */
export const getRecipientColorStyles = (colorOrIndex: TRecipientColor | number) => {
  const color = resolveRecipientColor(colorOrIndex);

  const withColor = (part: string) => clsx(classes[color], classes[part]);

  return {
    ...getRecipientCanvasColors(color),
    base: withColor("base"),
    fieldButton: withColor("fieldButton"),
    fieldButtonText: withColor("fieldButtonText"),
    fieldItem: withColor("fieldItem"),
    fieldItemInitials: withColor("fieldItemInitials"),
    comboBoxTrigger: withColor("comboBoxTrigger"),
    comboBoxItem: withColor("comboBoxItem"),
  };
};
