import { ChartLink } from "@graffiti/charts/core/link.tsx";
import { SequenceDiagram } from "@graffiti/charts/sequence-diagram/SequenceDiagram.tsx";
import { TraceWaterfall } from "@graffiti/charts/trace-waterfall/TraceWaterfall.tsx";
import { Stack } from "@mantine/core";
import { PathIcon, RobotIcon } from "@phosphor-icons/react";

import { Entry, Variant } from "../../Reference.tsx";
import {
  AGENT_MESSAGES,
  AGENT_PARTICIPANTS,
  REQUEST_MESSAGES,
  REQUEST_PARTICIPANTS,
} from "./sequenceData.ts";
import { SERVICES, TRACE_ID, TRACE_SPANS, TRACE_START } from "./traceWaterfallData.ts";

/** The sequence diagram on a request between services, beside its trace, and on an agent's turn. */
export function SequenceDiagramDemo() {
  return (
    <Entry
      name="SequenceDiagram"
      from="@graffiti/charts/sequence-diagram/SequenceDiagram.tsx"
      wide
      purpose="Messages between services, or between an agent and its tools, in time order: a lifeline per participant and an arrow per message, labeled with how long a call took. Calls are solid, replies dashed, and failures red, and a participant answering a call draws an activation bar until it replies. Select a message to light its call and reply; drag or ⌘-scroll to zoom down the time axis, and switch to spacing by time from the ⋯ menu to see where it waited. Inside a ChartLink, a message with a span lights beside its trace."
      props={[
        ["card, label", "a card with its title and mark, or a label alone to draw it bare"],
        ["participants", "lifelines left to right, each with its color and icon"],
        ["messages", "each call, reply, or one-way message, with when it was sent and its span"],
        [
          "selected, initialSelected, onSelect",
          "the selected message by its id, and the message handed back",
        ],
        ["actions", "the app’s links for a message, like its span in a trace"],
        ["initialSpacing", "order, a row each, or time, by when each was sent"],
      ]}
    >
      <Variant label="the thread page’s request, beside its trace in a ChartLink">
        <ChartLink>
          <Stack gap="var(--graffiti-section-gap)">
            <SequenceDiagram
              card={{ title: "GET /threads/:thread", icon: PathIcon, color: "grape" }}
              participants={REQUEST_PARTICIPANTS}
              messages={REQUEST_MESSAGES}
            />
            <TraceWaterfall
              spans={TRACE_SPANS}
              services={SERVICES}
              traceId={TRACE_ID}
              startedAt={TRACE_START}
              card={{ title: "GET /threads/:thread" }}
              detail={false}
              maxHeight={320}
            />
          </Stack>
        </ChartLink>
      </Variant>
      <Variant label="an agent fixing a test with its tools">
        <SequenceDiagram
          card={{ title: "Fix the flaky sync test", icon: RobotIcon, color: "grape" }}
          participants={AGENT_PARTICIPANTS}
          messages={AGENT_MESSAGES}
        />
      </Variant>
    </Entry>
  );
}
