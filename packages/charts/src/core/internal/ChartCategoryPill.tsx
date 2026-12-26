import "@graffiti/ui/theme/chart-colors.css";
import type { ReactElement, ReactNode } from "react";

export interface ChartCategoryPillProps {
  /** The middle of the category's band, in pixels from the plot's left. */
  center: number;
  top: number;
  /** The plot's width, which the pill stays inside. */
  width: number;
  /** How far from the plot's edges the pill's middle stays, so a long name isn't cut. */
  edge: number;
  children: ReactNode;
}

/**
 * The hovered category's name in a pill, in the cursor's colors, for a header too narrow to name
 * every column (a matrix's, under its groups).
 */
export function ChartCategoryPill({
  center,
  top,
  width,
  edge,
  children,
}: ChartCategoryPillProps): ReactElement {
  return (
    <span
      style={{
        position: "absolute",
        top: top + 1,
        left: Math.min(Math.max(edge, center), width - edge),
        transform: "translateX(-50%)",
        padding: "0 6px",
        lineHeight: "14px",
        whiteSpace: "nowrap",
        fontSize: "var(--graffiti-chart-font-size)",
        background: "var(--graffiti-chart-cursor-label)",
        color: "var(--graffiti-chart-cursor-label-ink)",
        borderRadius: "var(--mantine-radius-sm)",
        cornerShape: "squircle",
        userSelect: "none",
      }}
    >
      {children}
    </span>
  );
}
