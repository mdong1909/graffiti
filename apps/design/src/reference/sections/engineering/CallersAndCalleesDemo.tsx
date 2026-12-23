import { CallersAndCallees } from "@graffiti/charts/callers-and-callees/CallersAndCallees.tsx";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { FireIcon } from "@phosphor-icons/react";

import { Entry, Variant, entryAnchor } from "../../Reference.tsx";
import { LOAD_TEST_SAMPLES, PREVIOUS_PROFILE, PROFILE, loadTestProfile } from "./profileData.ts";

/** The menu item that opens the flame chart demo, as an app links a function to its own page. */
function openInFlameChart(): ReadonlyArray<Action> {
  return [
    {
      group: "open",
      label: "Open in flame chart",
      icon: FireIcon,
      href: permalinkHref(entryAnchor("FlameChart")),
    },
  ];
}

/** Callers and callees on made-up CPU profiles: one request, and a load test's 120,000 samples. */
export function CallersAndCalleesDemo() {
  const numbers = numberFormats(useTimeClock().region);
  return (
    <Entry
      name="CallersAndCallees"
      from="@graffiti/charts/callers-and-callees/CallersAndCallees.tsx"
      wide
      purpose="Every function in a CPU profile by its own time, and for the one picked, who called it above and what it called below, every call merged. Pick a function in the table, or click a caller or callee to pick it."
      props={[
        [
          "profile",
          "every call with its start, end, and caller, and what’s known about each function",
        ],
        ["previous", "the run before, so functions can be colored by how much they changed"],
        [
          "card, label",
          "a card with what was profiled as its title, or a name for a chart drawn bare",
        ],
        [
          "initialSelected",
          "the function picked first; the one with the most own time when left out",
        ],
        ["selected, onSelect", "the picked function, when the page keeps it"],
        ["actions", "the app’s ways to open a function elsewhere"],
      ]}
    >
      <Variant label="one request, JSON.parse picked">
        <CallersAndCallees
          card={{ title: "GET /threads/:thread, by function" }}
          profile={PROFILE}
          previous={PREVIOUS_PROFILE}
          initialSelected="JSON.parse"
          actions={openInFlameChart}
        />
      </Variant>
      <Variant label={`${numbers.count(LOAD_TEST_SAMPLES, "sample")} from a load test`}>
        <CallersAndCallees
          card={{ title: "GET /threads/:thread, load test by function" }}
          profile={loadTestProfile("before")}
          previous={loadTestProfile("previous")}
          initialSelected="JSON.parse"
        />
      </Variant>
    </Entry>
  );
}
