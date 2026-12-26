import "@mantine/core/styles/ColorSwatch.layer.css";
import { ColorSwatch, getThemeColor, useMantineTheme } from "@mantine/core";

/**
 * A `ListRow` mark that's only a color: an 8px dot centered on the title's line, for rows that
 * stand for series in a chart or a legend (accounts, hosts). `color` is a Mantine color
 * (`seriesColor(SERIES_COLORS[i] ?? "gray")` from `/color`, "grape.6") or any CSS color. For
 * anything else a row leads with, use `Mark`.
 */
export function RowSwatch({ color, label }: { color: string; label?: string }) {
  const theme = useMantineTheme();
  return (
    <span
      style={{
        flex: "none",
        display: "inline-flex",
        alignItems: "center",
        // The title's line: its font size times the row's line height.
        height: "calc(var(--mantine-font-size-sm) * 1.35)",
      }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <ColorSwatch size={8} withShadow={false} color={getThemeColor(color, theme)} />
    </span>
  );
}
