import { formatElapsed } from "@graffiti/charts/core/format.ts";
import { paintCss } from "@graffiti/charts/core/paint.ts";
import { StatusMatrix } from "@graffiti/charts/status-matrix/StatusMatrix.tsx";
import type {
  StatusColumn,
  StatusMeasure,
  StatusRow,
} from "@graffiti/charts/status-matrix/StatusMatrix.tsx";
import { Sparkline } from "@graffiti/charts/svg/Sparkline.tsx";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { timeOfDayLabel } from "@graffiti/shared/time/time.ts";
import { Badge } from "@graffiti/ui/Badge";
import type { BadgeTone } from "@graffiti/ui/Badge";
import { Dialog } from "@graffiti/ui/Dialog";
import { Mark } from "@graffiti/ui/Mark";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Card, Group, Stack, Text } from "@mantine/core";
import {
  BellSlashIcon,
  HardDrivesIcon,
  ListBulletsIcon,
  MapPinIcon,
  PulseIcon,
  RobotIcon,
  TableIcon,
  TimerIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import type { ReactElement } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import {
  FLEET,
  FLEET_STATES,
  HOST_CELLS,
  HOSTS,
  LOCATIONS,
  PROJECTS,
  SERVICES,
  THREAD_STATES,
  latencySeries,
  lastDeploy,
} from "./statusMatrixData.ts";
import type { FleetCell, HostCell } from "./statusMatrixData.ts";

const FLEET_TONES = {
  ok: "positive",
  slow: "warning",
  failing: "danger",
  idle: "neutral",
} as const satisfies Record<FleetCell["state"], BadgeTone>;

const HOST_TONES = {
  failed: "danger",
  waiting: "warning",
  busy: "info",
  idle: "neutral",
  none: "neutral",
} as const satisfies Record<HostCell["state"], BadgeTone>;

/** Errors stay red past 2%; under it, the amount sets how strong. */
const ERROR_RATE: StatusMeasure<FleetCell> = {
  value: "errors",
  label: "Error rate",
  icon: WarningIcon,
  paint: (cell) =>
    cell.errors === undefined
      ? null
      : cell.errors > 0.02
        ? "error"
        : { heat: Math.min(1, cell.errors / 0.02) },
};

/** p99 on a log scale, from 100 ms to 3 s. */
const LATENCY: StatusMeasure<FleetCell> = {
  value: "latency",
  label: "Latency",
  icon: TimerIcon,
  paint: (cell) =>
    cell.latency === undefined
      ? null
      : { heat: Math.min(1, Math.log10(Math.max(1, cell.latency / 100)) / Math.log10(30)) },
};

/** A share of requests, as a percent: 0.04%, 1.2%. */
function percent(
  share: number,
  number: (value: number, digits: { max: number }) => string,
): string {
  return `${number(share * 100, { max: share < 0.01 ? 2 : 1 })}%`;
}

function Fact({ label, value }: { label: string; value: string }): ReactElement {
  return (
    <Group gap={12} wrap="nowrap" justify="space-between">
      <Text fz="xs" c="dimmed">
        {label}
      </Text>
      <Text fz="xs" fw={500}>
        {value}
      </Text>
    </Group>
  );
}

/** A service in a location: its state, its p99 over six hours, and its last deploy. */
function FleetDetail({
  service,
  column,
  cell,
}: {
  service: StatusRow;
  column: StatusColumn;
  cell: FleetCell;
}): ReactElement {
  const clock = useTimeClock();
  const numbers = numberFormats(clock.region);
  const look = FLEET_STATES[cell.state];
  const deploy = lastDeploy(service.id);
  const series = latencySeries(cell, service.id.length * 1000 + LOCATIONS.indexOf(column));
  return (
    <Card>
      <Group gap="var(--graffiti-section-gap)" wrap="wrap" align="flex-start">
        <Group gap={8} wrap="nowrap" style={{ minWidth: 200 }}>
          <Mark color="gray" icon={HardDrivesIcon} size="sm" />
          <Stack gap={2}>
            <Text fz="sm" fw={600} ff="monospace">
              {service.label}
            </Text>
            <Group gap={4} wrap="nowrap">
              <MapPinIcon size={12} />
              <Text fz="xs" c="dimmed">
                {column.label}, {column.group}
              </Text>
            </Group>
          </Stack>
          <Badge size="xs" tone={FLEET_TONES[cell.state]}>
            {look.label}
          </Badge>
        </Group>
        {cell.state === "idle" ? null : (
          <>
            <Stack gap={2}>
              <Text fz="xs" c="dimmed">
                p99, six hours
              </Text>
              <Sparkline
                data={series}
                color={paintCss(look.paint)}
                width={280}
                height={44}
                label="p99 over six hours"
                describe={(index) => formatElapsed(series[index] ?? 0)}
              />
            </Stack>
            <Stack gap={4}>
              <Fact label="Errors" value={percent(cell.errors ?? 0, numbers.number)} />
              <Fact label="p99 now" value={formatElapsed(cell.latency ?? 0)} />
              <Fact
                label="Last deploy"
                value={
                  deploy
                    ? `${deploy.title}, ${timeOfDayLabel(deploy.at, clock)}`
                    : "None in six hours"
                }
              />
            </Stack>
          </>
        )}
      </Group>
    </Card>
  );
}

/** Every service in every location, with error rate and latency, and silencing a cell. */
function FleetMatrix(): ReactElement {
  const numbers = numberFormats(useTimeClock().region);
  const [silenced, setSilenced] = useState<ReadonlySet<string>>(new Set());
  const [asking, setAsking] = useState<{ row: StatusRow; column: StatusColumn } | null>(null);
  const cells = useMemo(
    () =>
      silenced.size === 0
        ? FLEET
        : FLEET.map((row, r) =>
            row.map((cell, c) =>
              silenced.has(`${SERVICES[r]?.id}@${LOCATIONS[c]?.id}`)
                ? { ...cell, hatched: true }
                : cell,
            ),
          ),
    [silenced],
  );
  return (
    <>
      <StatusMatrix
        card={{ title: "Services by location", icon: TableIcon, color: "green" }}
        rows={SERVICES}
        columns={LOCATIONS}
        cells={cells}
        states={FLEET_STATES}
        rowNoun="service"
        columnNoun="location"
        measures={[ERROR_RATE, LATENCY]}
        facts={(cell) =>
          cell.state === "idle"
            ? []
            : [
                { label: "Errors", value: percent(cell.errors ?? 0, numbers.number) },
                { label: "p99", value: formatElapsed(cell.latency ?? 0) },
                { label: "Requests a minute", value: numbers.compact(cell.requests ?? 0) },
              ]
        }
        detail={(service, column, cell) => (
          <FleetDetail service={service} column={column} cell={cell} />
        )}
        actions={(service, column, cell) => [
          {
            group: "open",
            label: "Show its traces",
            icon: PulseIcon,
            href: `#TraceWaterfall`,
          },
          ...(cell.hatched
            ? []
            : [
                {
                  group: "other" as const,
                  label: "Silence for an hour",
                  icon: BellSlashIcon,
                  asks: true,
                  onSelect: () => setAsking({ row: service, column }),
                },
              ]),
        ]}
      />
      <Dialog
        opened={asking !== null}
        onClose={() => setAsking(null)}
        icon={BellSlashIcon}
        title={asking ? `Silence ${asking.row.label} in ${asking.column.label}?` : ""}
        size="xs"
        footer={
          <>
            <Button variant="default" onClick={() => setAsking(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (asking) {
                  setSilenced((current) =>
                    new Set(current).add(`${asking.row.id}@${asking.column.id}`),
                  );
                }
                setAsking(null);
              }}
            >
              Silence
            </Button>
          </>
        }
      >
        <Text fz="sm">Its alerts stay quiet for an hour, then come back on their own.</Text>
      </Dialog>
    </>
  );
}

/** A host's threads in one project. */
function HostDetail({
  host,
  column,
  cell,
}: {
  host: StatusRow;
  column: StatusColumn;
  cell: HostCell;
}): ReactElement {
  const numbers = numberFormats(useTimeClock().region);
  return (
    <Card>
      <Group gap={8} wrap="nowrap">
        <Mark color="blue" icon={RobotIcon} size="sm" />
        <Text fz="sm" fw={600} ff="monospace">
          {host.label}
        </Text>
        <Text fz="sm" c="dimmed">
          {column.label}
        </Text>
        <Badge size="xs" tone={HOST_TONES[cell.state]}>
          {THREAD_STATES[cell.state].label}
        </Badge>
        <Text fz="xs" c="dimmed">
          {numbers.count(cell.threads, "thread")}
        </Text>
      </Group>
    </Card>
  );
}

/** A team's hosts by project, in the roomy rows a small grid gets. */
function HostMatrix(): ReactElement {
  const numbers = numberFormats(useTimeClock().region);
  return (
    <StatusMatrix
      card={{ title: "Hosts by project", icon: RobotIcon, color: "blue" }}
      rows={HOSTS}
      columns={PROJECTS}
      cells={HOST_CELLS}
      states={THREAD_STATES}
      rowNoun="host"
      columnNoun="project"
      roomy
      facts={(cell) =>
        cell.threads > 0 ? [{ label: "Threads", value: numbers.number(cell.threads) }] : []
      }
      detail={(host, column, cell) => <HostDetail host={host} column={column} cell={cell} />}
      actions={() => [
        {
          group: "open",
          label: "Show its threads",
          icon: ListBulletsIcon,
          href: `#EventLanes`,
        },
      ]}
    />
  );
}

/** The status matrix demo, on a made-up fleet and a made-up team's hosts. */
export function StatusMatrixDemo() {
  return (
    <Entry
      name="StatusMatrix"
      from="@graffiti/charts/status-matrix/StatusMatrix.tsx"
      wide
      purpose="Shows anything by anything as one grid of cells, like every service in every location, colored by state or by a measure. Rows sort worst first and count their trouble beside each name. Hover for a crosshair and a tip, click a cell for its detail, use the arrow keys to move, and right-click for actions."
    >
      <Variant label="40 services in 300 locations">
        <FleetMatrix />
      </Variant>
      <Variant label="hosts by project, roomy">
        <HostMatrix />
      </Variant>
    </Entry>
  );
}
