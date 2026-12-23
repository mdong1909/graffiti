import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { EventLine } from "@graffiti/ui/EventLine";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { Chip, Group, Stack } from "@mantine/core";
import { PulseIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { PageColumn } from "../../components/page-column";
import { getEventKind } from "../../estate/event-kinds";
import { EventMark } from "../../estate/event-mark";
import { EventSentence, getEventText } from "../../estate/event-sentence";
import { EVENTS, NOW } from "../../estate/events";
import { formatTime, groupByDay } from "../../estate/feed";
import { TOOLS } from "../../tools";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "Day by day",
  summary: "Every event on one line, under its day, with a filter for each tool.",
  tradeOff: "Nothing is hidden, but clock-ins crowd out the contracts until you filter.",
  status: "draft",
  order: 1,
};

const ALL = "all";

const REPORTING_TOOLS = TOOLS.filter((tool) =>
  EVENTS.some((event) => getEventKind(event.kind).tool === tool.slug),
);

export const Sketch = () => {
  const [selectedTool, setSelectedTool] = useState(ALL);

  const events = EVENTS.filter(
    (event) => selectedTool === ALL || getEventKind(event.kind).tool === selectedTool,
  );

  return (
    <PageColumn title="Feed">
      <Chip.Group value={selectedTool} onChange={setSelectedTool}>
        <Group gap={6}>
          <Chip value={ALL} size="xs" variant="light">
            Everything
          </Chip>
          {REPORTING_TOOLS.map((tool) => (
            <Chip key={tool.slug} value={tool.slug} size="xs" variant="light">
              {tool.name}
            </Chip>
          ))}
        </Group>
      </Chip.Group>

      <Sections>
        {groupByDay(events, NOW).map((day) => (
          <Section key={day.key} title={day.label}>
            <Stack gap={10}>
              {day.events.map((event) => (
                <EventLine
                  key={event.id}
                  mark={<EventMark event={event} size="xs" />}
                  time={formatTime(event.at)}
                  title={getEventText(event)}
                >
                  <EventSentence event={event} />
                </EventLine>
              ))}
            </Stack>
          </Section>
        ))}

        {events.length === 0 && (
          <EmptyNote icon={PulseIcon} bordered>
            Nothing has happened here yet
          </EmptyNote>
        )}
      </Sections>
    </PageColumn>
  );
};
