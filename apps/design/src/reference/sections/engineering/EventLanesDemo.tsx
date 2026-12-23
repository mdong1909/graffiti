import { ChartCard } from "@graffiti/charts/ChartCard.tsx";
import { ChartLink } from "@graffiti/charts/core/link.tsx";
import { EventLanes } from "@graffiti/charts/event-lanes/EventLanes.tsx";
import { Treemap } from "@graffiti/charts/treemap/Treemap.tsx";
import { TeamMark } from "@graffiti/ui/people/TeamMark";
import { Stack, Text } from "@mantine/core";
import {
  FlagIcon,
  RobotIcon,
  RowsIcon,
  TreeStructureIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import {
  CHANGE_KINDS,
  CHANGE_LANES,
  SIX_HOURS,
  THREAD_KINDS,
  THREAD_LANES,
  THREAD_SECTIONS,
} from "./eventLanesData.ts";
import {
  FIRST_TURN,
  PROJECTS,
  TEAM_KINDS,
  TEAM_MODULES,
  TEAM_RANGE,
  TEAM_STATE_COLORS,
  TEAM_THREADS,
  bigTeam,
  turnSteps,
} from "./teamLanesData.ts";

const TEAM_COLOR_MODES = [TEAM_STATE_COLORS];

// A section that's a team draws the team's own mark in place of an icon, and a fact apart from
// its name.
const TEAM_SECTIONS = PROJECTS.map((section) =>
  section.id === "hosts"
    ? {
        ...section,
        mark: (
          <TeamMark
            team={{ id: "hosts", name: "Hosts", color: "var(--mantine-color-teal-6)" }}
            size={20}
          />
        ),
        end: (
          <Text span fz="xs" c="dimmed">
            On call
          </Text>
        ),
      }
    : section,
);

/** The team's 30 threads, with 300 a menu item away, and each turn's steps under its lane. */
function TeamThreads() {
  const [big, setBig] = useState(false);
  const threads = useMemo(() => (big ? bigTeam() : TEAM_THREADS), [big]);
  return (
    <EventLanes
      key={big ? "big" : "team"}
      label="Threads over time"
      card={{ title: "Team", icon: UsersThreeIcon, color: "cyan" }}
      facts="thread"
      lanes={threads}
      kinds={TEAM_KINDS}
      sections={TEAM_SECTIONS}
      range={TEAM_RANGE}
      colorModes={TEAM_COLOR_MODES}
      detail={turnSteps}
      initialSelected={big ? undefined : FIRST_TURN}
      labelWidth={240}
      itemLabels={false}
      chartActions={() => [
        {
          group: "other",
          label: big ? "Show the team’s 30 threads" : "Show 300 threads",
          icon: RowsIcon,
          onSelect: () => setBig(!big),
        },
      ]}
    />
  );
}

/** The modules the team is changing; picking one narrows the lanes to the threads changing it. */
function ModulesCard() {
  return (
    <ChartCard title="What they’re changing" icon={TreeStructureIcon} color="violet">
      <Treemap root={TEAM_MODULES} height={220} unit="lines changed" label="Modules" levels={2} />
      <Text fz="xs" c="dimmed">
        Pick a module to see only the threads changing it.
      </Text>
    </ChartCard>
  );
}

/** The event lanes demo, on made-up changes, threads, and a team's agents. */
export function EventLanesDemo() {
  return (
    <Entry
      name="EventLanes"
      from="@graffiti/charts/event-lanes/EventLanes.tsx"
      wide
      purpose="Shows things that happen over time, a lane per source, on one time axis, so causes sit beside their effects. Bars show what lasted and stripes show waiting; points are dots, icons, rings, or a person’s face. Lanes group by section and under their parent, however deep. Select a turn to see its steps under its lane. Inside a ChartLink, picking something a lane’s refs name narrows the lanes to those touching it. Hover for a tip, click to select, ⌘-scroll to zoom, and right-click for actions."
    >
      <Variant label="what changed and what fired">
        <EventLanes
          label="What changed and what fired"
          card={{ title: "Threads API", icon: FlagIcon, color: "blue" }}
          lanes={CHANGE_LANES}
          kinds={CHANGE_KINDS}
          range={SIX_HOURS}
        />
      </Variant>
      <Variant label="threads by project, with faces and stripes">
        <EventLanes
          label="Agent threads by project"
          card={{ title: "Threads by project", icon: RobotIcon, color: "violet" }}
          lanes={THREAD_LANES}
          kinds={THREAD_KINDS}
          sections={THREAD_SECTIONS}
          range={SIX_HOURS}
          labelWidth={180}
        />
      </Variant>
      <Variant label="a team’s 30 threads with their turns’ steps, 300 in its ⋯ menu, over the modules they change">
        <ChartLink>
          <Stack gap="var(--graffiti-section-gap)">
            <TeamThreads />
            <ModulesCard />
          </Stack>
        </ChartLink>
      </Variant>
      <Variant label="a team colored by kind, listed flat">
        <EventLanes
          label="Threads over time"
          card={{ title: "Team", icon: UsersThreeIcon, color: "cyan" }}
          facts="thread"
          lanes={TEAM_THREADS.slice(14, 23)}
          kinds={TEAM_KINDS}
          range={TEAM_RANGE}
          detail={turnSteps}
          labelWidth={240}
          itemLabels={false}
          maxHeight={300}
        />
      </Variant>
    </Entry>
  );
}
