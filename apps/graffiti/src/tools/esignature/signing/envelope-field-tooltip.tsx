import { useFieldPageCoords } from "@graffiti/client/hooks/use-field-page-coords.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import { Tooltip } from "@mantine/core";
import { clsx } from "clsx";

import classes from "~/tools/esignature/viewer/field.module.css";

type EnvelopeFieldToolTipProps = {
  color?: "default" | "warning" | null;
  children: React.ReactNode;
  className?: string;
  field: Pick<
    Field,
    "id" | "inserted" | "fieldMeta" | "positionX" | "positionY" | "width" | "height" | "page"
  >;
  /**
   * Overrides whether the tooltip is shown. Defaults to showing while the field is not
   * inserted, which does not cover inserted fields that still need attention.
   */
  open?: boolean;
  /**
   * The side of the field the tooltip is shown on. Defaults to above it.
   */
  side?: "top" | "bottom";
};

/**
 * Renders a tooltip for a given field.
 */
export function EnvelopeFieldToolTip({
  children,
  color,
  className = "",
  field,
  open,
  side = "top",
}: EnvelopeFieldToolTipProps) {
  const coords = useFieldPageCoords(field, { relativeToPage: true });

  return (
    <div
      id="field-tooltip"
      className={classes.tooltipAnchor}
      style={{
        top: `${coords.y}px`,
        left: `${coords.x}px`,
        height: `${coords.height}px`,
        width: `${coords.width}px`,
      }}
    >
      <Tooltip
        label={children}
        opened={open ?? (!field.inserted || !field.fieldMeta)}
        position={side}
        offset={2}
        withArrow
        zIndex={40}
        className={clsx(
          classes.tooltip,
          color === "warning" ? classes.tooltipWarning : classes.tooltipDefault,
          className,
        )}
      >
        <div className={classes.tooltipTrigger} />
      </Tooltip>
    </div>
  );
}
