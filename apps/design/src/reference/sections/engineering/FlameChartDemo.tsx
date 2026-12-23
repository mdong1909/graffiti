import { FlameChart } from "@graffiti/charts/flame-chart/FlameChart.tsx";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { StackIcon } from "@phosphor-icons/react";

import { Entry, Variant, entryAnchor } from "../../Reference.tsx";
import { LOAD_TEST_SAMPLES, PREVIOUS_PROFILE, PROFILE, loadTestProfile } from "./profileData.ts";

/** The menu item that opens the callers and callees demo, as an app links a function to its own page. */
function openInCallers(): ReadonlyArray<Action> {
  return [
    {
      group: "open",
      label: "Open in callers and callees",
      icon: StackIcon,
      href: permalinkHref(entryAnchor("CallersAndCallees")),
    },
  ];
}

/** The flame chart on made-up CPU profiles: one request, and a load test's 120,000 samples. */
export function FlameChartDemo() {
  const numbers = numberFormats(useTimeClock().region);
  return (
    <Entry
      name="FlameChart"
      from="@graffiti/charts/flame-chart/FlameChart.tsx"
      wide
      purpose="A CPU profile in time order: each call is a bar under its caller on the elapsed time axis, colored by its function’s own time. Frames too small to see merge until you zoom in. Click a frame to zoom to it, use the arrow keys to move between callers, callees, and neighbors, and pick one of the hottest functions to light its frames."
      props={[
        [
          "profile",
          "every call with its start, end, and caller, and what’s known about each function",
        ],
        ["previous", "the run before, so frames can be colored by how much they changed"],
        [
          "card, label",
          "a card with what was profiled as its title, or a name for a chart drawn bare",
        ],
        [
          "selected, initialSelected, onSelect",
          "the selected call, by its index in the profile; selecting one zooms to it",
        ],
        ["actions", "the app’s ways to open a call’s function elsewhere"],
      ]}
    >
      <Variant label="one request, against the run before">
        <FlameChart
          card={{ title: "GET /threads/:thread, CPU" }}
          profile={PROFILE}
          previous={PREVIOUS_PROFILE}
          actions={openInCallers}
        />
      </Variant>
      <Variant label={`${numbers.count(LOAD_TEST_SAMPLES, "sample")} from a load test`}>
        <FlameChart
          card={{ title: "GET /threads/:thread, load test" }}
          profile={loadTestProfile("before")}
          previous={loadTestProfile("previous")}
        />
      </Variant>
    </Entry>
  );
}
