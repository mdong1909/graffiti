import type {
  AccessAppearance,
  CodeHighlightId,
  ColorMode,
  CustomSurfaces,
  RegionFormats,
} from "@graffiti/shared/theme/appearance.ts";
import { CODE_HIGHLIGHT_BASE, CODE_HIGHLIGHTS } from "@graffiti/shared/theme/appearance.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { ChoiceSelectOptions } from "@graffiti/ui/ChoiceSelect";
import type { DotState } from "@graffiti/ui/StatusDot";
import { DesktopIcon, MoonIcon, PauseIcon, SparkleIcon, SunIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

// What Appearance's form offers, in the order and words of the approved design.

export const COLOR_MODE_OPTIONS: ReadonlyArray<{ value: ColorMode; label: string; icon: Icon }> = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "auto", label: "Auto", icon: DesktopIcon },
];

/** Named colors to start a custom base from, the approved swatches (OKLCH 0.52–0.76). */
export const CUSTOM_SWATCHES: ReadonlyArray<{ name: string; color: string }> = [
  { name: "Tomato", color: "#cc2827" },
  { name: "Marigold", color: "#eba002" },
  { name: "Fern", color: "#05893e" },
  { name: "Lagoon", color: "#058379" },
  { name: "Sky", color: "#0779b2" },
  { name: "Iris", color: "#594fd7" },
  { name: "Orchid", color: "#a23db8" },
  { name: "Rose", color: "#c5256d" },
];

export const SURFACE_OPTIONS: ReadonlyArray<{ value: CustomSurfaces; label: string }> = [
  { value: "none", label: "None" },
  { value: "subtle", label: "Subtle" },
  { value: "strong", label: "Strong" },
];

/** Match base first, then Pierre's, then the rest. */
export const HIGHLIGHT_OPTIONS: ChoiceSelectOptions<CodeHighlightId> = [
  { value: CODE_HIGHLIGHT_BASE.id, label: CODE_HIGHLIGHT_BASE.name },
  ...["Pierre", "More"].map((group) => ({
    group,
    items: CODE_HIGHLIGHTS.filter(
      (highlight) => highlight.id.startsWith("pierre") === (group === "Pierre"),
    ).map((highlight) => ({ value: highlight.id, label: highlight.name })),
  })),
];

export const TIME_OPTIONS: ReadonlyArray<{ value: RegionFormats["time"]; label: string }> = [
  { value: "12", label: "12-hour" },
  { value: "24", label: "24-hour" },
];

/** The same time in each format, for the preview. */
export const TIME_SAMPLES: Record<RegionFormats["time"], string> = {
  "12": "3:04 PM",
  "24": "15:04",
};

export const DATE_OPTIONS: ReadonlyArray<{ value: RegionFormats["date"]; label: string }> = [
  { value: "mdy", label: "Dec 15, 2026" },
  { value: "dmy", label: "15 Dec 2026" },
  { value: "ymd", label: "2026-12-15" },
];

export const NUMBER_OPTIONS: ReadonlyArray<{ value: RegionFormats["numbers"]; label: string }> = [
  { value: "comma", label: "1,234.5" },
  { value: "dot", label: "1.234,5" },
  { value: "space", label: "1 234,5" },
];

/** Each week start drawn as the week it gives. */
export const WEEK_OPTIONS: ReadonlyArray<{ value: RegionFormats["week"]; label: string }> = [
  { value: "sunday", label: "Sun–Sat" },
  { value: "monday", label: "Mon–Sun" },
  { value: "saturday", label: "Sat–Fri" },
];

/** How many steps each text size raises the font sizes. */
export const TEXT_STEP: Record<AccessAppearance["text"], number> = {
  default: 0,
  large: 1,
  larger: 2,
};

export const TEXT_OPTIONS: ReadonlyArray<{ value: AccessAppearance["text"]; label: string }> = [
  { value: "default", label: "Default" },
  { value: "large", label: "Large" },
  { value: "larger", label: "Larger" },
];

export const DENSITY_OPTIONS: ReadonlyArray<{
  value: AccessAppearance["density"];
  label: string;
}> = [
  { value: "comfortable", label: "Comfortable" },
  { value: "compact", label: "Compact" },
];

export const MOTION_OPTIONS: ReadonlyArray<{
  value: AccessAppearance["motion"];
  label: string;
  icon: Icon;
}> = [
  { value: "auto", label: "Auto", icon: DesktopIcon },
  { value: "reduce", label: "Reduce", icon: PauseIcon },
  { value: "full", label: "Full", icon: SparkleIcon },
];

export const CONTRAST_OPTIONS: ReadonlyArray<{
  value: AccessAppearance["contrast"];
  label: string;
}> = [
  { value: "standard", label: "Standard" },
  { value: "higher", label: "Higher" },
];

export const STATUS_COLOR_OPTIONS: ReadonlyArray<{
  value: AccessAppearance["status"];
  label: string;
}> = [
  { value: "standard", label: "Standard" },
  { value: "safe", label: "Color-blind safe" },
];

/** Status dots in each palette: Standard, or blue for passing so red and green never pair. */
export const STATUS_SAMPLES: ReadonlyArray<{ state: DotState; label: string; safe: ToolColor }> = [
  { state: "operational", label: "Passing", safe: "blue" },
  { state: "degraded", label: "Slow", safe: "yellow" },
  { state: "outage", label: "Failing", safe: "red" },
];
