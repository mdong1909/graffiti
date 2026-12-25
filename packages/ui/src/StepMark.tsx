import type { AsksColor, ToolColor } from "@graffiti/shared/theme/color.ts";
import type { Icon } from "@phosphor-icons/react";

import { Mark } from "./Mark.tsx";

/**
 * A step's kind as an `xs` mark with a bold icon: a command, a read, an edit, a
 * search. Give each kind its own color, so a run of steps reads down the column by kind.
 */
export function StepMark({
  icon: KindIcon,
  color,
}: {
  icon: Icon;
  color: ToolColor | "gray" | AsksColor;
}) {
  return (
    <Mark color={color} size="xs">
      <KindIcon size={12} weight="bold" />
    </Mark>
  );
}
