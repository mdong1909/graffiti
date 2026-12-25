import type { ListDateRange } from "@graffiti/shared/listDates.ts";
import type { MomentRange } from "@graffiti/shared/time/momentRange.ts";
import { wallClock } from "@graffiti/shared/time/time.ts";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { TimeRangePicker } from "@graffiti/ui/TimeRangePicker";
import { useState } from "react";

import { Entry, Variant } from "../Reference.tsx";

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

/** The time a page covers: a window, or any two times or days. */
export function TimeRangePickerEntry() {
  // Offsets from the page's own clock, so the server and the browser agree.
  const now = useNow();
  return (
    <Entry
      name="TimeRangePicker"
      from="@graffiti/ui/TimeRangePicker"
      purpose="The time a page or a list covers: the switch of windows, with one more segment that holds an exact range and opens a panel to pick one. Start and end take typed times and pasted timestamps, in your time zone or UTC. On a phone it’s one button and a sheet. A list with other filters passes the same props as ListFilters’ dates."
      props={[
        ["presets", "every window the page takes; quick has the few on the switch"],
        ["exact", "times for exact ones, days where a list has no use for them"],
        ["kept", "how many days are kept, who says so, and how much there was"],
        ["asked", "the window asked for, while the page shows something shorter"],
        ["compare", "for a page that also draws the period before"],
      ]}
      insteadOf="a date input, or a menu of time ranges"
      wide
    >
      {now !== null && (
        <>
          <Variant label="A window, on data kept for 30 days: the last segment opens the panel">
            <TimesDemo start="1d" />
          </Variant>
          <Variant label="Exact times, compared with the period before">
            <TimesDemo start={{ from: now - 5 * HOUR, before: now - 4 * HOUR }} compared />
          </Variant>
          <Variant label="Asked for more than the page can show">
            <TimesDemo start={{ from: now - 2 * DAY, before: now }} asked="7d" />
          </Variant>
          <Variant label="Days alone">
            <DaysDemo now={now} />
          </Variant>
        </>
      )}
    </Entry>
  );
}

const WINDOWS = ["1h", "6h", "1d", "3d", "7d", "30d", "90d"] as const;
type TimesWindow = (typeof WINDOWS)[number];

/** Made-up requests over the days kept, six hours each: busier by day, with one spike. */
const COUNTS = Array.from(
  { length: 120 },
  (_, index) => 40 + ((index % 4) * 18 + ((index * 7) % 11)) + (index === 116 ? 90 : 0),
);

function TimesDemo({
  start,
  compared = false,
  asked,
}: {
  start: TimesWindow | MomentRange;
  compared?: boolean;
  asked?: TimesWindow;
}) {
  const [range, setRange] = useState(start);
  const [compare, setCompare] = useState(compared);
  return (
    <TimeRangePicker
      presets={WINDOWS}
      quick={["1h", "6h", "1d", "7d"]}
      initial="1d"
      exact="times"
      value={range}
      onChange={setRange}
      asked={range === start ? asked : undefined}
      kept={{ days: 30, note: "Requests are kept for 30 days.", counts: COUNTS }}
      compare={{ on: compare, onChange: setCompare }}
    />
  );
}

function DaysDemo({ now }: { now: number }) {
  const { timeZone } = useTimeClock();
  const [days, setDays] = useState<"7d" | "30d" | "any" | ListDateRange>(() => ({
    from: wallClock(now - 15 * DAY, timeZone).date,
    to: wallClock(now - 9 * DAY, timeZone).date,
  }));
  return (
    <TimeRangePicker
      presets={["7d", "30d", "any"]}
      initial="30d"
      exact="days"
      value={days}
      onChange={setDays}
    />
  );
}
