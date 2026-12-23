import { FlameGraph } from "@graffiti/charts/flame-graph/FlameGraph.tsx";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { StackIcon } from "@phosphor-icons/react";

import { Entry, Variant, entryAnchor } from "../../Reference.tsx";
import { LOAD_TEST_SAMPLES, PROFILE, PROFILE_AFTER, loadTestProfile } from "./profileData.ts";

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

/** The flame graph on made-up CPU profiles, after a fix and compared with the run before it. */
export function FlameGraphDemo() {
  const numbers = numberFormats(useTimeClock().region);
  return (
    <Entry
      name="FlameGraph"
      from="@graffiti/charts/flame-graph/FlameGraph.tsx"
      wide
      purpose="A CPU profile with every stack merged: each function is as wide as its time down that path. Given the run before, it opens compared with it: each bar red where it grew and blue where it shrank. Click a bar to zoom to it, with its callers across the top and a path back."
      props={[
        [
          "profile",
          "every call with its start, end, and caller, and what’s known about each function",
        ],
        ["previous", "the run before, which opens the graph compared with it"],
        [
          "card, label",
          "a card with what was profiled as its title, or a name for a graph drawn bare",
        ],
        ["selected, initialSelected, onSelect", "the selected node, which the graph zooms to"],
        ["actions", "the app’s ways to open a node’s function elsewhere"],
      ]}
    >
      <Variant label="after a fix, against the run before">
        <FlameGraph
          card={{ title: "GET /threads/:thread, after the fix" }}
          profile={PROFILE_AFTER}
          previous={PROFILE}
          actions={openInCallers}
        />
      </Variant>
      <Variant label={`${numbers.count(LOAD_TEST_SAMPLES, "sample")} from a load test`}>
        <FlameGraph
          card={{ title: "GET /threads/:thread, load test after the fix" }}
          profile={loadTestProfile("after")}
          previous={loadTestProfile("before")}
        />
      </Variant>
    </Entry>
  );
}
