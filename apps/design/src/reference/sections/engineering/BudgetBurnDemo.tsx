import { behindPace, budgetForecast } from "@graffiti/charts/budget-burn/budget.ts";
import { BudgetBurn } from "@graffiti/charts/budget-burn/BudgetBurn.tsx";
import { ChartCard } from "@graffiti/charts/ChartCard.tsx";
import { copyAction } from "@graffiti/charts/core/actions.ts";
import { formatPercent } from "@graffiti/charts/core/format.ts";
import { TimeSync, useTimeSync } from "@graffiti/charts/core/time.tsx";
import type { TimeRange } from "@graffiti/charts/core/time.tsx";
import { dateText, timeOfDayLabel } from "@graffiti/shared/time/time.ts";
import type { Action } from "@graffiti/ui/actions";
import { Badge } from "@graffiti/ui/Badge";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Group, Text } from "@mantine/core";
import {
  AlarmIcon,
  ArrowCounterClockwiseIcon,
  CalendarBlankIcon,
  CalendarDotsIcon,
  ClockIcon,
  GaugeIcon,
  MagnifyingGlassPlusIcon,
  TrendDownIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import {
  LIMIT_RESETS,
  LIMIT_WINDOW,
  SLO_BANDS,
  SLO_BURN,
  SLO_SAMPLES,
  SLO_SLOPE,
  SLO_WINDOW,
  USAGE_SAMPLES,
  USAGE_SLOPE,
} from "./budgetBurnData.ts";
import { HOUR, MINUTE, NOW } from "./latencyHeatmapData.ts";

const DAY = 24 * HOUR;

const PRESETS = [
  { value: "window", label: "December", icon: CalendarBlankIcon },
  { value: "days", label: "Two days", icon: CalendarDotsIcon },
  { value: "hours", label: "Six hours", icon: ClockIcon },
] as const;

type RangePreset = (typeof PRESETS)[number]["value"];

function rangeFor(preset: RangePreset): TimeRange {
  switch (preset) {
    case "days":
      return { from: NOW - 2 * DAY, to: NOW };
    case "hours":
      return { from: NOW - 6 * HOUR, to: NOW + 30 * MINUTE };
    case "window":
      return SLO_WINDOW;
  }
}

/**
 * The card's menu: which stretch to show, the forecast, and, in the card's ⋯, the whole range once
 * zoomed (the chart's own menu adds that itself).
 */
function useBudgetMenu(forecast: boolean, setForecast: (on: boolean) => void) {
  const sync = useTimeSync();
  return (card: boolean): ReadonlyArray<Action> => {
    const span = sync ? sync.view.to - sync.view.from : 0;
    const current: RangePreset | null =
      span > 20 * DAY
        ? "window"
        : Math.abs(span - 2 * DAY) < HOUR
          ? "days"
          : Math.abs(span - 6.5 * HOUR) < 10 * MINUTE
            ? "hours"
            : null;
    const menu: Array<Action> = [
      {
        group: "other",
        label: "Show",
        icon: MagnifyingGlassPlusIcon,
        choices: PRESETS.map((preset) => ({
          label: preset.label,
          icon: preset.icon,
          current: preset.value === current,
          onSelect: () => sync?.setView(rangeFor(preset.value)),
        })),
      },
      {
        group: "other",
        label: forecast ? "Hide forecast" : "Show forecast",
        icon: TrendDownIcon,
        onSelect: () => setForecast(!forecast),
      },
    ];
    if (card && sync && span < sync.full.to - sync.full.from - 1) {
      menu.push({
        group: "other",
        label: "Show the whole range",
        icon: ArrowCounterClockwiseIcon,
        onSelect: () => sync.setView(sync.full),
      });
    }
    return menu;
  };
}

function SloCard() {
  const clock = useTimeClock();
  const [forecast, setForecast] = useState(true);
  const menu = useBudgetMenu(forecast, setForecast);
  const left = SLO_SAMPLES.at(-1)?.value ?? 1;
  const behind = behindPace("remaining", SLO_WINDOW, NOW, left);
  const end = budgetForecast("remaining", SLO_WINDOW, NOW, left, SLO_SLOPE);
  return (
    <ChartCard
      title="Threads API availability"
      icon={AlarmIcon}
      color="red"
      actions={() => menu(true)}
      end={
        <>
          <Badge
            size="xs"
            tone="neutral"
            tip="Good means answered without an error, in under half a second."
          >
            99.9% good
          </Badge>
          <Badge size="xs" tone={behind ? "danger" : "positive"}>
            {behind ? "Behind pace" : "Ahead of pace"}
          </Badge>
        </>
      }
    >
      <Group gap={16} wrap="wrap">
        <Text fz="sm">
          <b>{formatPercent(left, clock.region)}</b> of the budget left
        </Text>
        {end.runsOut && forecast ? (
          <Group gap={4} wrap="nowrap">
            <WarningIcon size={14} color="var(--graffiti-chart-error)" weight="fill" />
            <Text fz="sm" c="dimmed">
              Runs out {dateText(end.at, clock)}, {timeOfDayLabel(end.at, clock)} at this week’s
              rate
            </Text>
          </Group>
        ) : null}
      </Group>
      <BudgetBurn
        label="Error budget left in December"
        mode="remaining"
        window={SLO_WINDOW}
        samples={SLO_SAMPLES}
        slope={SLO_SLOPE}
        color="red"
        bands={SLO_BANDS}
        burn={SLO_BURN}
        forecast={forecast}
        actions={(datum) => (datum.kind === "band" ? [copyAction("title", datum.band.title)] : [])}
        chartActions={() => menu(false)}
      />
    </ChartCard>
  );
}

function UsageCard() {
  const clock = useTimeClock();
  const used = USAGE_SAMPLES.at(-1)?.value ?? 0;
  const end = budgetForecast(
    "used",
    LIMIT_WINDOW,
    USAGE_SAMPLES.at(-1)?.at ?? NOW,
    used,
    USAGE_SLOPE,
  );
  return (
    <ChartCard
      title="Weekly usage limit"
      icon={GaugeIcon}
      color="violet"
      end={
        <Badge size="xs" tone={end.runsOut ? "danger" : "positive"}>
          {end.runsOut ? "Runs out before it resets" : "On pace"}
        </Badge>
      }
    >
      <Text fz="sm">
        <b>{formatPercent(used, clock.region)}</b> used, resets {dateText(LIMIT_RESETS, clock)},{" "}
        {timeOfDayLabel(LIMIT_RESETS, clock)}
      </Text>
      <BudgetBurn
        label="Weekly usage limit used"
        mode="used"
        window={LIMIT_WINDOW}
        samples={USAGE_SAMPLES}
        slope={USAGE_SLOPE}
        color="violet"
        height={120}
      />
    </ChartCard>
  );
}

/** The budget burn demo, on a made-up month of errors and a week of usage. */
export function BudgetBurnDemo() {
  return (
    <Entry
      name="BudgetBurn"
      from="@graffiti/charts/budget-burn/BudgetBurn.tsx"
      purpose="What’s left of an error budget against the even pace that spends it by the window’s end, with a forecast at the current rate, the stretches that spent it, and burn rates over the last hour and six. The same chart draws a usage limit: the share used climbing toward its reset. Hover for the moment’s numbers, click a band to see what it spent, and right-click to zoom to it."
      props={[
        [
          "card",
          "its title, and its mark: an hourglass in orange unless given; or a label alone, for none",
        ],
        ["mode", "remaining for an error budget, used for a limit"],
        ["slope", "how fast the share moves from now, for the forecast"],
        ["bands", "stretches that spent budget, selectable"],
        ["burn", "burn rates for the strip under the plot"],
        ["selected", "the band or moment picked, with initialSelected and onSelect"],
        ["actions", "menu items for a band or a moment, beside the chart’s own"],
      ]}
    >
      <Variant label="an error budget over a month">
        <TimeSync full={SLO_WINDOW}>
          <SloCard />
        </TimeSync>
      </Variant>
      <Variant label="a usage limit over a week">
        <TimeSync full={LIMIT_WINDOW}>
          <UsageCard />
        </TimeSync>
      </Variant>
    </Entry>
  );
}
