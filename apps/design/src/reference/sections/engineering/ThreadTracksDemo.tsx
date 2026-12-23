import { FlameChart } from "@graffiti/charts/flame-chart/FlameChart.tsx";

import { Entry, Variant } from "../../Reference.tsx";
import { PAGE_LOAD_PROFILE } from "./threadProfileData.ts";

/** The flame chart as a browser's performance panel: an overview, a track per thread, and long tasks. */
export function ThreadTracksDemo() {
  return (
    <Entry
      name="FlameChart"
      from="@graffiti/charts/flame-chart/FlameChart.tsx"
      wide
      purpose="A profile in time order, as a browser’s performance panel draws one. The overview shows how busy the threads were by package, with long tasks in red along its top; drag across it to zoom every track to that stretch. Each thread gets a track of its own, and a task on the main thread longer than 50 ms gets a red corner, with its time past the budget striped."
      props={[
        ["profile", "every call with its start, end, caller, and, on a root call, its thread"],
        ["profile.threads", "the threads in track order; main: true marks long tasks on one"],
        ["longTask", "the budget in milliseconds before a task is long; 50 by default"],
      ]}
    >
      <Variant label="a page load on the main thread and two workers">
        <FlameChart card={{ title: "Opening the notes app" }} profile={PAGE_LOAD_PROFILE} />
      </Variant>
    </Entry>
  );
}
