import { formatCount } from "@graffiti/charts/core/format.ts";
import { TimeSync } from "@graffiti/charts/core/time.tsx";
import { LinesAndAreas } from "@graffiti/charts/lines-and-areas/LinesAndAreas.tsx";
import { MemoryTimeline } from "@graffiti/charts/memory-timeline/MemoryTimeline.tsx";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Stack } from "@mantine/core";
import { GlobeIcon } from "@phosphor-icons/react";

import { Entry, Variant } from "../../Reference.tsx";
import {
  GC_EVENTS,
  HEAP_LIMIT,
  HEAP_SAMPLES,
  HEAP_SPACES,
  MEMORY_RANGE,
  REQUESTS_PER_MINUTE,
} from "./memoryData.ts";

/** The memory timeline on a made-up API process, alone and beside its requests on one time axis. */
export function MemoryTimelineDemo() {
  const { region } = useTimeClock();
  return (
    <Entry
      name="MemoryTimeline"
      from="@graffiti/charts/memory-timeline/MemoryTimeline.tsx"
      wide
      purpose="The heap over time, stacked by space, with every garbage collection marked under it: a ring for a minor one, a filled dot for a major one, larger the longer it paused. The allocation rate, what the heap grew by plus what collections freed, can run underneath. Hover for a moment’s numbers or a collection’s pause; drag to zoom, and inside a TimeSync it zooms with the charts around it."
      props={[
        [
          "card",
          "its title, and its mark: a memory chip in teal unless given; or a label alone, for none",
        ],
        ["spaces", "the heap’s spaces, stacked first at the bottom, each with its color"],
        ["samples", "bytes used in each space at each moment"],
        ["gcs", "each collection’s time, kind, pause, what it freed, and why"],
        ["limit", "the heap’s limit, drawn as a line"],
        ["allocation", "opens with the allocation rate shown"],
        ["axis", "leave it out under a TimeAxis shared with other charts"],
        ["selected", "the moment or collection picked, with initialSelected and onSelect"],
        ["actions", "menu items for a moment or a collection, beside the chart’s own"],
      ]}
    >
      <Variant label="half an hour of a leaking cache, with the allocation rate">
        <MemoryTimeline
          card={{ title: "notes-api, heap" }}
          spaces={HEAP_SPACES}
          samples={HEAP_SAMPLES}
          gcs={GC_EVENTS}
          range={MEMORY_RANGE}
          limit={HEAP_LIMIT}
          allocation
        />
      </Variant>
      <Variant label="beside its requests, in one TimeSync">
        <TimeSync full={MEMORY_RANGE}>
          <Stack gap="var(--graffiti-section-gap)">
            <LinesAndAreas
              card={{ title: "notes-api, requests", icon: GlobeIcon, color: "blue" }}
              start={MEMORY_RANGE.from}
              step={60_000}
              series={[
                {
                  id: "requests",
                  label: "Requests",
                  color: { color: "blue" },
                  values: REQUESTS_PER_MINUTE,
                },
              ]}
              format={(value) => `${formatCount(value, region)}/min`}
              unit="requests a minute"
            />
            <MemoryTimeline
              card={{ title: "notes-api, heap" }}
              spaces={HEAP_SPACES}
              samples={HEAP_SAMPLES}
              gcs={GC_EVENTS}
              range={MEMORY_RANGE}
              limit={HEAP_LIMIT}
            />
          </Stack>
        </TimeSync>
      </Variant>
    </Entry>
  );
}
