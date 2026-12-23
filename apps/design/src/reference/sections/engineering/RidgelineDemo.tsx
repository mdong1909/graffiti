import { Ridgeline } from "@graffiti/charts/ridgeline/Ridgeline.tsx";
import { hourLabel } from "@graffiti/shared/time/time.ts";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { ClockIcon } from "@phosphor-icons/react";
import { useMemo } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { LATEST, hourlyGroups, routeGroups } from "./distributionData.ts";

const ROUTES = routeGroups(LATEST);
/** The 24 hours up to the demo clock, two hours a row. */
const DAY_START = Date.UTC(2026, 11, 15, 15, 0);

function HourlyRidges() {
  const clock = useTimeClock();
  const groups = useMemo(
    () =>
      hourlyGroups(DAY_START).map((group) => ({
        ...group,
        label: hourLabel(group.at, clock),
        color: "grape" as const,
      })),
    [clock],
  );
  return (
    <Ridgeline
      card={{ title: "Listing threads, every two hours", icon: ClockIcon, color: "grape" }}
      groups={groups}
      band={24}
    />
  );
}

/** The ridgeline demo: a day of one route by the hour, and every route in the latest release. */
export function RidgelineDemo() {
  return (
    <Entry
      name="Ridgeline"
      from="@graffiti/charts/ridgeline/Ridgeline.tsx"
      wide
      purpose="Each group’s density as a ridge on its own row, sharing one value axis and rising a little into the row above, with its median marked. Read top to bottom, a day’s hours or a run of releases show a shift or a second mode as the shape changing. Hover a ridge for its percentiles; the menu switches the scale, scales ridges by area instead of to one height, marks the quartiles, and sets the smoothing."
      props={[
        [
          "card",
          "its title, and its mark: mountains in teal unless given; or a label alone, for none",
        ],
        ["groups", "one ridge each, top to bottom"],
        ["band", "pixels per row"],
        ["overlap", "how many rows the tallest ridge rises, 1.8 by default"],
        ["initialScale", "“log” or “linear”"],
        ["format", "how a value reads; milliseconds by default"],
        ["selected", "the ridge picked, by its group’s id, with initialSelected and onSelect"],
        ["actions", "menu items for a ridge, beside the chart’s own"],
      ]}
    >
      <Variant label="one route through a day, by the hour">
        <HourlyRidges />
      </Variant>
      <Variant label="every route in 4.14">
        <Ridgeline card={{ title: "Latency by route" }} groups={ROUTES} band={34} overlap={1.5} />
      </Variant>
    </Entry>
  );
}
