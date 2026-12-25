import type { ListWindow } from "@graffiti/shared/listDates.ts";
import { SegmentedControl, Text } from "@mantine/core";
import { fbs } from "fbtee";

export type { ListWindow } from "@graffiti/shared/listDates.ts";

/** A window as a phrase, for a list that offers only one and a phone's list of them. */
export function listWindowSentence(window: ListWindow): string {
  switch (window) {
    case "1h":
      return fbs("Last hour", "How far back a list goes");
    case "6h":
      return fbs("Last 6 hours", "How far back a list goes");
    case "1d":
      return fbs("Last day", "How far back a list goes");
    case "3d":
      return fbs("Last 3 days", "How far back a list goes");
    case "7d":
      return fbs("Last 7 days", "How far back a list goes");
    case "2w":
      return fbs("Last 2 weeks", "How far back a list goes");
    case "30d":
      return fbs("Last 30 days", "How far back a list goes");
    case "90d":
      return fbs("Last 90 days", "How far back a list goes");
    case "any":
      return fbs("Any time", "How far back a list goes");
  }
}

const ORDER: ReadonlyArray<ListWindow> = ["1h", "6h", "1d", "3d", "7d", "2w", "30d", "90d", "any"];

/** `windows`, shortest first. */
export function inWindowOrder<T extends ListWindow>(windows: ReadonlyArray<T>): Array<T> {
  return windows.toSorted((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
}

/**
 * How far back a list goes, last in a tool page's `ToolHomeToolbar`: Mantine's
 * `SegmentedControl` over the windows the page offers, shortest first. A list with one window
 * shows it as a quiet phrase ("Last 2 weeks") in the same place, so how far back a list goes is
 * always found at the toolbar's end. Where any two days or times can be picked too, it's a
 * `TimeRangePicker`.
 */
export function TimeWindow<T extends ListWindow>({
  choices,
  value,
  onChange,
}: {
  choices: ReadonlyArray<T>;
  /** The window shown; null while the list's dates are something else, like days picked by hand. */
  value: T | null;
  onChange?: ((window: T) => void) | undefined;
}) {
  const shown = inWindowOrder(choices);
  if (shown.length <= 1) {
    return (
      <Text size="sm" c="dimmed" ml="auto" style={{ userSelect: "none", whiteSpace: "nowrap" }}>
        {value && listWindowSentence(value)}
      </Text>
    );
  }
  return (
    <SegmentedControl
      aria-label="Time range"
      ml="auto"
      data={shown.map((window) => ({
        value: window,
        label: window === "any" ? listWindowSentence(window) : window,
      }))}
      value={value ?? ""}
      onChange={(next) => {
        const window = shown.find((each) => each === next);
        if (window && onChange) {
          onChange(window);
        }
      }}
    />
  );
}
