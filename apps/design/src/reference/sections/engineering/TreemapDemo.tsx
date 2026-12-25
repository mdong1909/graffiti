import { ChartCard } from "@graffiti/charts/ChartCard.tsx";
import { ChartLegend } from "@graffiti/charts/ChartLegend.tsx";
import type { ChartLegendItem } from "@graffiti/charts/ChartLegend.tsx";
import { colorByAction } from "@graffiti/charts/core/actions.ts";
import { formatBytes } from "@graffiti/charts/core/format.ts";
import { ChartLink, useChartLink } from "@graffiti/charts/core/link.tsx";
import type { LinkedThing } from "@graffiti/charts/core/link.tsx";
import { chartSeriesColor, paintCss } from "@graffiti/charts/core/paint.ts";
import { TREEMAP_OUTLINES } from "@graffiti/charts/treemap/treemap.ts";
import { Treemap } from "@graffiti/charts/treemap/Treemap.tsx";
import type { Action } from "@graffiti/ui/actions";
import { Box, Group, Stack, Text, UnstyledButton } from "@mantine/core";
import {
  ArrowSquareOutIcon,
  CodeIcon,
  FileTextIcon,
  GitDiffIcon,
  HardDrivesIcon,
  PackageIcon,
  RowsIcon,
  SquaresFourIcon,
  TestTubeIcon,
  TextAaIcon,
  TreeStructureIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import type { ReactElement } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import {
  AREAS,
  BUNDLE,
  CHANGES,
  FILE_TYPES,
  STEP_LABELS,
  TEAMS,
  TESTED_LABELS,
  WORKERS,
  WORKER_KEYS,
  changedBy,
  codeTree,
  importsAround,
  makeFiles,
  treeOf,
} from "./treemapData.ts";
import type { CodeColorBy, ColorBy, RepoFile, SizeBy } from "./treemapData.ts";

type Dataset = "code" | "changes" | "bundle" | "large";

interface DatasetInfo {
  readonly label: string;
  readonly icon: Icon;
  readonly files: () => ReadonlyArray<RepoFile>;
  readonly size: SizeBy;
  readonly color: ColorBy;
}

const DATASETS = {
  code: {
    label: "Agent app’s code",
    icon: CodeIcon,
    files: () => makeFiles(420, 3),
    size: "lines",
    color: "owner",
  },
  changes: {
    label: "Turn 14’s changes",
    icon: GitDiffIcon,
    files: () => CHANGES,
    size: "lines",
    color: "change",
  },
  bundle: {
    label: "Agent app’s browser bundle",
    icon: PackageIcon,
    files: () => BUNDLE,
    size: "bytes",
    color: "type",
  },
  large: {
    label: "A repository of 20,000 files",
    icon: HardDrivesIcon,
    files: () => makeFiles(20_000, 11),
    size: "lines",
    color: "owner",
  },
} as const satisfies Record<Dataset, DatasetInfo>;
const DATASET_KEYS: ReadonlyArray<Dataset> = ["code", "changes", "bundle", "large"];

const COLOR_OPTIONS = [
  { value: "owner" as const, label: "Owner", icon: UsersThreeIcon },
  { value: "change" as const, label: "Change", icon: GitDiffIcon },
  { value: "type" as const, label: "Type", icon: FileTextIcon },
];

function legendFor(by: ColorBy): Array<{ id: string; label: string; color: string }> {
  if (by === "owner") {
    return [
      ...TEAMS.map((team, index) => ({
        id: team,
        label: team,
        color: paintCss({ color: chartSeriesColor(index) }),
      })),
      { id: "none", label: "No owner", color: paintCss({ color: "gray" }) },
    ];
  }
  if (by === "type") {
    return Object.values(FILE_TYPES).map((type) => ({
      id: type.label,
      label: type.label,
      color: paintCss({ color: type.color }),
    }));
  }
  return [
    { id: "added", label: "Mostly added", color: paintCss({ diff: -0.9 }) },
    { id: "even", label: "Even", color: paintCss({ diff: 0 }) },
    { id: "removed", label: "Mostly removed", color: paintCss({ diff: 0.9 }) },
    { id: "unchanged", label: "Unchanged", color: paintCss({ color: "gray", part: "fill" }) },
  ];
}

/** What the treemap's outlines mean, after its fills in the legend. */
const OUTLINE_ITEMS: ReadonlyArray<ChartLegendItem> = (
  [
    ["changed", "Changed"],
    ["affected", "Imports what changed"],
    ["warning", "Two agents change it"],
  ] as const
).map(([outline, label]) => ({
  id: outline,
  label,
  mark: { kind: "outline", ...TREEMAP_OUTLINES[outline] },
}));

/** A repository, a turn's changes, a bundle, or 20,000 files, each colored and sized its own way. */
function RepositoryMap(): ReactElement {
  const [dataset, setDataset] = useState<Dataset>("code");
  const [colorBy, setColorBy] = useState<ColorBy>("owner");
  const [sizeBy, setSizeBy] = useState<SizeBy>("lines");
  const [labels, setLabels] = useState(true);
  const info: DatasetInfo = DATASETS[dataset];
  const files = useMemo(() => info.files(), [info]);
  const root = useMemo(
    () => treeOf(dataset === "large" ? "monorepo" : "agent-app", files, colorBy, sizeBy),
    [dataset, files, colorBy, sizeBy],
  );
  const show = (next: Dataset) => {
    setDataset(next);
    setColorBy(DATASETS[next].color);
    setSizeBy(DATASETS[next].size);
  };
  const menu = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: "Show",
      icon: TreeStructureIcon,
      choices: DATASET_KEYS.map((key) => ({
        label: DATASETS[key].label,
        icon: DATASETS[key].icon,
        current: key === dataset,
        onSelect: () => show(key),
      })),
    },
    colorByAction(colorBy, COLOR_OPTIONS, setColorBy),
    sizeBy === "lines"
      ? {
          group: "other",
          label: "Size by bytes",
          icon: HardDrivesIcon,
          onSelect: () => setSizeBy("bytes"),
        }
      : {
          group: "other",
          label: "Size by lines",
          icon: RowsIcon,
          onSelect: () => setSizeBy("lines"),
        },
    {
      group: "other",
      label: labels ? "Hide labels" : "Show labels",
      icon: TextAaIcon,
      onSelect: () => setLabels(!labels),
    },
  ];
  return (
    <ChartCard title={info.label} icon={info.icon} color="orange" actions={menu}>
      <ChartLegend align="start" items={legendFor(colorBy)} />
      <Treemap
        key={dataset}
        root={root}
        unit={sizeBy}
        format={sizeBy === "lines" ? undefined : formatBytes}
        label={info.label}
        labels={labels}
        actions={(node, path) => [
          {
            group: "open",
            label: node.children ? "Open folder" : "Open file",
            icon: ArrowSquareOutIcon,
            href: `/ui/engineering-charts?path=${encodeURIComponent(path)}#entry-treemap`,
          },
          ...(dataset === "changes"
            ? []
            : [
                {
                  group: "other" as const,
                  label: "Show its changes",
                  icon: GitDiffIcon,
                  onSelect: () => show("changes"),
                },
              ]),
        ]}
      />
    </ChartCard>
  );
}

/** Stand-ins for a thread's lanes: pointing at one lights the modules its agent changes. */
function WorkerLanes(): ReactElement {
  const link = useChartLink();
  return (
    <Group gap={16}>
      {WORKER_KEYS.map((key) => {
        const worker = WORKERS[key];
        const refs = changedBy(key);
        const thing: LinkedThing = {
          kind: "turn",
          id: key,
          label: worker.label,
          refs,
        };
        const { model } = worker;
        return (
          <UnstyledButton
            key={key}
            onMouseEnter={() => link.hover(thing)}
            onMouseLeave={() => link.hover(null)}
            onFocus={() => link.hover(thing)}
            onBlur={() => link.hover(null)}
          >
            <Group gap={6} wrap="nowrap">
              {"mark" in model ? (
                <Box
                  w={14}
                  h={14}
                  fz={14}
                  style={{ display: "grid", placeItems: "center", flex: "none" }}
                >
                  {model.mark}
                </Box>
              ) : (
                <model.icon size={14} color={paintCss({ color: model.color, part: "line" })} />
              )}
              <Text fz="xs">{worker.label}</Text>
              <Text fz="xs" c="dimmed">
                {refs.length} modules
              </Text>
            </Group>
          </UnstyledButton>
        );
      })}
    </Group>
  );
}

const CODE_COLOR_OPTIONS = [
  { value: "change" as const, label: "Lines changed", icon: GitDiffIcon },
  { value: "tests" as const, label: "How well it’s tested", icon: TestTubeIcon },
  { value: "area" as const, label: "Area", icon: SquaresFourIcon },
];

/** An agent app's modules by area, with one turn's change, who made it, and what it affects. */
function CodeMap(): ReactElement {
  const [colorBy, setColorBy] = useState<CodeColorBy>("change");
  const [selected, setSelected] = useState<string | null>(null);
  const root = useMemo(() => codeTree(colorBy), [colorBy]);
  return (
    <ChartCard
      title="Agent app’s code, with turn 14’s change"
      icon={GitDiffIcon}
      color="orange"
      actions={() => [colorByAction(colorBy, CODE_COLOR_OPTIONS, setColorBy)]}
    >
      <ChartLink>
        <ChartLegend
          align="start"
          ramp={
            colorBy === "change"
              ? {
                  scale: "heat",
                  hue: "orange",
                  empty: true,
                  title: "Changed",
                  steps: STEP_LABELS,
                  to: STEP_LABELS.at(-1),
                }
              : colorBy === "tests"
                ? {
                    scale: "heat",
                    hue: "teal",
                    empty: true,
                    title: "Tested",
                    steps: TESTED_LABELS,
                    to: TESTED_LABELS.at(-1),
                  }
                : undefined
          }
          items={[
            ...(colorBy === "change" || colorBy === "tests"
              ? []
              : AREAS.map((area, index) => ({
                  id: area.name,
                  label: area.name,
                  color: paintCss({ color: chartSeriesColor(index) }),
                }))),
            ...OUTLINE_ITEMS,
          ]}
        />
        <WorkerLanes />
        <Treemap
          root={root}
          height={420}
          unit="lines"
          label="Agent app’s code"
          levels={2}
          selected={selected}
          onSelect={(node) => setSelected(node?.id ?? null)}
          related={(node) => importsAround(node.id)}
          actions={(node, path) => [
            {
              group: "open",
              label: node.children ? "Open area" : "Open module",
              icon: ArrowSquareOutIcon,
              href: `/ui/engineering-charts?path=${encodeURIComponent(path)}#entry-treemap`,
            },
          ]}
        />
        <Group gap={24} align="flex-end">
          <Stack gap={4}>
            <Text fz="xs" c="dimmed">
              Thumbnail
            </Text>
            <Box w={200}>
              <Treemap
                root={root}
                thumbnail
                height={120}
                unit="lines"
                label="Agent app’s code, small"
              />
            </Box>
          </Stack>
          <Stack gap={4}>
            <Text fz="xs" c="dimmed">
              On a phone, the same shape turned
            </Text>
            <Box w={120}>
              <Treemap
                root={root}
                thumbnail
                height={200}
                unit="lines"
                label="Agent app’s code, on a phone"
              />
            </Box>
          </Stack>
        </Group>
      </ChartLink>
    </ChartCard>
  );
}

/** The treemap demo, on made-up data. */
export function TreemapDemo(): ReactElement {
  return (
    <Entry
      name="Treemap"
      from="@graffiti/charts/treemap/Treemap.tsx"
      wide
      purpose="Nested sizes as nested tiles: a repository, a bundle, a turn’s changes, or who owns what. Each tile can carry a fill, an outline, badges, and pins for who and what changes it. Click a folder to zoom in and a file to select it; the breadcrumbs go back. ⌘-scroll or pinch to zoom anywhere, and deeper folders open as they grow. 20,000 files stay smooth."
      props={[
        [
          "card",
          "Its title, and its mark: squares in orange unless given; or a label alone, for none",
        ],
        ["format", "How a size reads: counts by default, or bytes"],
        ["levels", "How many levels of folders open at once"],
        ["actions", "A tile’s own actions, like opening the file"],
        [
          "selected",
          "The selected tile, when the page keeps it, or initialSelected to start on one",
        ],
        ["related", "What lights with a tile: what it imports and what imports it"],
        ["thumbnail", "A small map with no labels, pins, or pointing"],
      ]}
    >
      <Variant label="a repository, a turn’s changes, a bundle, or 20,000 files, from the ⋯ menu">
        <RepositoryMap />
      </Variant>
      <Variant label="an agent app’s modules, with one turn’s change and who made it">
        <CodeMap />
      </Variant>
    </Entry>
  );
}
