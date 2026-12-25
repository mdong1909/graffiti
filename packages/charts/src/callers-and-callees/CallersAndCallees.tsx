import type { Action } from "@graffiti/ui/actions";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Group, SimpleGrid, Stack, Table, Text } from "@mantine/core";
import { ArrowDownIcon, ArrowUpIcon, SortAscendingIcon, StackIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useCallback, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import type { ChartTip } from "../core/Chart.tsx";
import { formatChange, formatElapsed, formatPercent } from "../core/format.ts";
import { useChartState } from "../core/internal/chartState.ts";
import { paintCss } from "../core/paint.ts";
import type { ChartPaint } from "../core/paint.ts";
import {
  profileColorByAction,
  profileFunctionActions,
} from "../flame-chart/internal/profileActions.ts";
import { ProfileLegend } from "../flame-chart/internal/ProfileLegend.tsx";
import {
  callersOf,
  calleesOf,
  changeBetween,
  colorByChoices,
  framePaint,
  functionTotals,
  functionWhere,
  heatByFunction,
  indexProfile,
} from "../flame-chart/profile.ts";
import type { FlameNode, FunctionTotal, Profile, ProfileColorBy } from "../flame-chart/profile.ts";
import { FlameGraphPlot } from "../flame-graph/internal/FlameGraphPlot.tsx";
import { ChartButton } from "../internal/ChartButton.tsx";
import { valueExtent } from "../internal/scale.ts";
import { ValueBar } from "../internal/ValueBar.tsx";
import { sortFunctions } from "./internal/functionTable.ts";
import type { FunctionSort } from "./internal/functionTable.ts";

/**
 * The table and its graphs, named by a `card` (what was profiled, as its title: "GET
 * /threads/:thread, by function"; a stack mark, indigo, unless the card names another) or by a
 * `label` alone, drawn bare.
 */
export type CallersAndCalleesProps = CallersAndCalleesOwnProps & ChartCardOrLabel;

interface CallersAndCalleesOwnProps {
  profile: Profile;
  /** The run before, so functions can be colored by how much they changed. */
  previous?: Profile | undefined;
  /** The picked function, when the page keeps it; the chart keeps its own otherwise. */
  selected?: string | undefined;
  /** The function picked first; the one with the most own time when left out. */
  initialSelected?: string | undefined;
  /** Told each function picked; one is always picked, so it's never null. */
  onSelect?: ((fn: string) => void) | undefined;
  /** The app's ways to open a function elsewhere, in its rows' and bars' menus. */
  actions?: ((fn: string) => ReadonlyArray<Action>) | undefined;
}

/**
 * Every function in a CPU profile by its own time, and for the one picked, who called it above
 * and what it called below, every call merged. Clicking a caller or callee picks it; the arrow
 * keys move the pick while the table is focused.
 */
export function CallersAndCallees({
  profile,
  previous,
  selected,
  initialSelected,
  onSelect,
  actions,
  ...props
}: CallersAndCalleesProps): ReactElement {
  const named = resolveChartCard(props, { icon: StackIcon, color: "indigo" });
  const { region } = useTimeClock();
  const index = indexProfile(profile);
  const rows = useMemo(() => functionTotals(index), [index]);
  const before = useMemo(
    () =>
      previous
        ? new Map(functionTotals(indexProfile(previous)).map((row) => [row.fn, row.total]))
        : null,
    [previous],
  );
  const heatOf = useMemo(() => heatByFunction(rows), [rows]);
  const totalOf = useMemo(() => new Map(rows.map((row) => [row.fn, row.total])), [rows]);
  const [colorBy, setColorBy] = useState<ProfileColorBy>("heat");
  const [sort, setSort] = useState<FunctionSort>("self");
  // A new profile opens on its own hottest function, not one the last profile had.
  const [ownPicked, setPicked] = useChartState(
    () => initialSelected ?? sortFunctions(rows, "self")[0]?.fn ?? "",
    [profile],
  );
  const picked = selected ?? ownPicked;
  // Which node is selected, and in which graph: the callers' and the callees' share keys.
  const [selectedNode, setSelectedNode] = useChartState<{
    direction: "up" | "down";
    key: string;
  } | null>(null, [profile]);
  const callers = useMemo(() => callersOf(index, picked), [index, picked]);
  const callees = useMemo(() => calleesOf(index, picked), [index, picked]);
  const changeOf = useCallback(
    (fn: string) => changeBetween(totalOf.get(fn) ?? 0, before?.get(fn)),
    [totalOf, before],
  );
  const amountOf = useCallback(
    (fn: string) => (colorBy === "diff" ? changeOf(fn) : (heatOf.get(fn) ?? 0)),
    [colorBy, changeOf, heatOf],
  );
  const paint = useCallback(
    (node: FlameNode) => framePaint(profile, node.fn, colorBy, amountOf(node.fn)),
    [profile, colorBy, amountOf],
  );
  const swatchOf = (fn: string): ChartPaint =>
    colorBy === "package"
      ? {
          color:
            profile.packages?.find((each) => each.id === profile.functions?.[fn]?.package)?.color ??
            "gray",
        }
      : colorBy === "heat"
        ? { heat: amountOf(fn) }
        : { diff: amountOf(fn) };
  const pick = (fn: string) => {
    setPicked(fn);
    onSelect?.(fn);
    setSelectedNode(null);
  };
  const actionsFor = (fn: string): Array<Action> =>
    profileFunctionActions({
      fn,
      profile,
      open: [
        {
          group: "open",
          label: "Open in callers and callees",
          icon: StackIcon,
          onSelect: () => pick(fn),
        },
        ...(actions?.(fn) ?? []),
      ],
      compare: previous ? () => setColorBy("diff") : undefined,
    });
  const tooltip =
    (root: FlameNode) =>
    (node: FlameNode): ChartTip => {
      const where = functionWhere(profile, node.fn);
      return {
        label: node.fn,
        items: [
          ...(where ? [where] : []),
          {
            id: "total",
            label: node === root ? "In all" : `Within ${root.fn}`,
            value: formatElapsed(node.total),
          },
          {
            id: "share",
            label: "Share",
            value: formatPercent(node.total / Math.max(Number.EPSILON, root.total), region),
          },
          ...(colorBy === "diff"
            ? [
                {
                  id: "change",
                  label: "Change from previous run",
                  value: formatChange(changeOf(node.fn), region),
                  color: paintCss({ diff: changeOf(node.fn) }),
                },
              ]
            : []),
        ],
      };
    };
  const onNode = (node: FlameNode | null, direction: "up" | "down") => {
    if (node && node.fn !== picked) {
      pick(node.fn);
    } else {
      setSelectedNode(node ? { direction, key: node.id } : null);
    }
  };
  const menu = (): Array<Action> => [
    profileColorByAction(colorBy, colorByChoices(profile, previous !== undefined), setColorBy),
    {
      group: "other",
      label: sort === "self" ? "Sort by time in all" : "Sort by own time",
      icon: SortAscendingIcon,
      onSelect: () => setSort(sort === "self" ? "total" : "self"),
    },
  ];
  const graph = (root: FlameNode, direction: "up" | "down", label: string, summary: string) => (
    <FlameGraphPlot
      label={label}
      summary={summary}
      root={root}
      focusKey={root.id}
      selectedKey={selectedNode?.direction === direction ? selectedNode.key : null}
      onSelect={(node) => onNode(node, direction)}
      onActivate={(node) => pick(node.fn)}
      direction={direction}
      sort="weight"
      paint={paint}
      tooltip={tooltip(root)}
      actions={(node) => actionsFor(node.fn)}
      chartActions={() => actionsFor(picked)}
      hideRoot={direction === "down"}
    />
  );
  const calls = callees.total - callees.self;
  return (
    <ChartCardOrBare card={named.card} actions={menu}>
      <ProfileLegend profile={profile} colorBy={colorBy} />
      <SimpleGrid
        cols={{ base: 1, lg: 2 }}
        spacing="var(--graffiti-section-gap)"
        role="group"
        aria-label={named.label}
      >
        <FunctionTable
          rows={rows}
          sort={sort}
          onSort={setSort}
          picked={picked}
          onPick={pick}
          colorOf={(fn) => paintCss(swatchOf(fn))}
          actionsFor={actionsFor}
        />
        <Stack gap="xs">
          <GraphLabel icon={ArrowUpIcon}>Called by</GraphLabel>
          {graph(
            callers,
            "up",
            `Callers of ${picked}`,
            `${picked}: called from ${callers.children.length} ${callers.children.length === 1 ? "place" : "places"}, ${formatElapsed(callers.total)} in all.`,
          )}
          {graph(
            callees,
            "down",
            `Callees of ${picked}`,
            callees.children.length > 0
              ? `${picked} calls ${callees.children.length} ${callees.children.length === 1 ? "function" : "functions"}, ${formatElapsed(calls)} of its time.`
              : `${picked} calls nothing.`,
          )}
          {callees.children.length > 0 ? (
            <GraphLabel icon={ArrowDownIcon}>Calls</GraphLabel>
          ) : (
            <Text fz="xs" c="dimmed">
              Calls nothing: all its time is its own.
            </Text>
          )}
        </Stack>
      </SimpleGrid>
    </ChartCardOrBare>
  );
}

function GraphLabel({ icon: LabelIcon, children }: { icon: Icon; children: string }): ReactElement {
  return (
    <Group gap="xs" wrap="nowrap" style={{ userSelect: "none" }}>
      <LabelIcon size={12} weight="bold" color="var(--graffiti-chart-axis)" aria-hidden />
      <Text fz="xs" fw={600} c="dimmed">
        {children}
      </Text>
    </Group>
  );
}

function SortHeader({
  label,
  column,
  sort,
  onSort,
}: {
  label: string;
  column: FunctionSort;
  sort: FunctionSort;
  onSort: (column: FunctionSort) => void;
}): ReactElement {
  return (
    <Table.Th
      ta="right"
      aria-sort={sort === column ? "descending" : "none"}
      w="6rem"
      style={{ whiteSpace: "nowrap", userSelect: "none" }}
    >
      <ChartButton onClick={() => onSort(column)} fz="xs" fw={600}>
        <Group gap={4} wrap="nowrap" justify="flex-end">
          {label}
          {sort === column ? <ArrowDownIcon size={12} weight="bold" aria-hidden /> : null}
        </Group>
      </ChartButton>
    </Table.Th>
  );
}

function TimeCell({
  value,
  most,
  color,
}: {
  value: number;
  most: number;
  color: string;
}): ReactElement {
  return (
    <Table.Td ta="right">
      <Stack gap={4} align="flex-end">
        <Text fz="xs" style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
          {formatElapsed(value)}
        </Text>
        <ValueBar share={value / Math.max(Number.EPSILON, most)} color={color} />
      </Stack>
    </Table.Td>
  );
}

/** Every function, sorted by a column, as a grid; ↑ and ↓ move the pick while it's focused. */
function FunctionTable({
  rows,
  sort,
  onSort,
  picked,
  onPick,
  colorOf,
  actionsFor,
}: {
  rows: ReadonlyArray<FunctionTotal>;
  sort: FunctionSort;
  onSort: (sort: FunctionSort) => void;
  picked: string;
  onPick: (fn: string) => void;
  colorOf: (fn: string) => string;
  actionsFor: (fn: string) => ReadonlyArray<Action>;
}): ReactElement {
  const sorted = useMemo(() => sortFunctions(rows, sort), [rows, sort]);
  const mostSelf = Math.max(0, valueExtent(rows, (row) => row.self)[1]);
  const mostTotal = Math.max(0, valueExtent(rows, (row) => row.total)[1]);
  const hovered = useRef<string | null>(null);
  const rowIds = useId();
  const pickedAt = sorted.findIndex((row) => row.fn === picked);
  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }
    event.preventDefault();
    const at = Math.min(
      sorted.length - 1,
      Math.max(0, pickedAt + (event.key === "ArrowDown" ? 1 : -1)),
    );
    const next = sorted[at];
    if (next) {
      onPick(next.fn);
      document.getElementById(`${rowIds}-${at}`)?.scrollIntoView({ block: "nearest" });
    }
  };
  return (
    <ContextMenu actions={() => actionsFor(hovered.current ?? picked)} label="Functions">
      <Box
        onPointerLeave={() => (hovered.current = null)}
        mah="28rem"
        style={{ overflow: "auto", borderRadius: "var(--graffiti-chart-radius)" }}
      >
        {/* A grid whose rows are picked: focus stays on the table and the picked row is the active one. */}
        <Table
          role="grid"
          aria-label="Functions"
          aria-activedescendant={pickedAt >= 0 ? `${rowIds}-${pickedAt}` : undefined}
          tabIndex={0}
          onKeyDown={onKeyDown}
          highlightOnHover
          stickyHeader
          verticalSpacing={4}
          fz="xs"
          style={{ outlineOffset: -2 }}
        >
          <Table.Thead>
            <Table.Tr>
              <Table.Th fz="xs" style={{ userSelect: "none" }}>
                Function
              </Table.Th>
              <SortHeader label="Its own" column="self" sort={sort} onSort={onSort} />
              <SortHeader label="In all" column="total" sort={sort} onSort={onSort} />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {sorted.map((row, at) => {
              const on = row.fn === picked;
              const color = colorOf(row.fn);
              return (
                <Table.Tr
                  key={row.fn}
                  id={`${rowIds}-${at}`}
                  aria-selected={on}
                  onClick={() => onPick(row.fn)}
                  onPointerEnter={() => (hovered.current = row.fn)}
                  style={{
                    cursor: "pointer",
                    background: on ? "var(--graffiti-chart-hover)" : undefined,
                  }}
                >
                  <Table.Td>
                    <Group gap="xs" wrap="nowrap">
                      <span
                        aria-hidden
                        style={{
                          width: 8,
                          height: 8,
                          flex: "none",
                          borderRadius: "var(--mantine-radius-xl)",
                          cornerShape: "round",
                          background: color,
                        }}
                      />
                      <Text fz="xs" truncate ff="monospace" fw={on ? 600 : 400}>
                        {row.fn}
                      </Text>
                    </Group>
                  </Table.Td>
                  <TimeCell value={row.self} most={mostSelf} color={color} />
                  <TimeCell value={row.total} most={mostTotal} color={color} />
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </Box>
    </ContextMenu>
  );
}
