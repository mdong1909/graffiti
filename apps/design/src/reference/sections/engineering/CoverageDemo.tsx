import { ChartCard } from "@graffiti/charts/ChartCard.tsx";
import { coverageTotals, firstUncoveredLine } from "@graffiti/charts/code-coverage/coverage.ts";
import type { CoverageRun } from "@graffiti/charts/code-coverage/coverage.ts";
import { CoverageFile } from "@graffiti/charts/code-coverage/CoverageFile.tsx";
import { CoverageStrip } from "@graffiti/charts/code-coverage/CoverageStrip.tsx";
import { paintCss } from "@graffiti/charts/core/paint.ts";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Group, Stack, Text } from "@mantine/core";
import {
  ArrowSquareOutIcon,
  FileTsIcon,
  ShieldCheckIcon,
  TestTubeIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactElement } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { COVERAGE_LIST, SETTLE_COVERAGE, SETTLE_PATH, SETTLE_SOURCE } from "./coverageData.ts";

/** A file in Pierre's code view, with an editor link in each line's menu. */
function SettleCoverage({ maxLines }: { maxLines?: number }): ReactElement {
  return (
    <CoverageFile
      path={SETTLE_PATH}
      contents={SETTLE_SOURCE}
      lines={SETTLE_COVERAGE}
      maxLines={maxLines}
      actions={(line) => [
        {
          group: "open",
          label: "Open on the code host",
          icon: ArrowSquareOutIcon,
          href: `https://code.example.com/relay/blob/main/src/ledger/settle.ts#L${line}`,
        },
      ]}
      chartActions={() => [
        {
          group: "open",
          label: "Open the tests that cover it",
          icon: TestTubeIcon,
          href: "https://code.example.com/relay/blob/main/src/ledger/settle.test.ts",
        },
      ]}
    />
  );
}

/** The run picked in the list, the file it's in, and the line it would open at. */
interface CoverageListPick {
  path: string;
  run: CoverageRun;
  line: number;
}

/** A list of files, each with its share and its strip; picking a run says where it would go. */
function CoverageList(): ReactElement {
  const clock = useTimeClock();
  const numbers = numberFormats(clock.region);
  const [picked, setPicked] = useState<CoverageListPick | null>(null);
  return (
    <ChartCard title="relay’s coverage by file" icon={ShieldCheckIcon} color="green">
      <Stack gap={10}>
        {COVERAGE_LIST.map((file) => {
          const totals = coverageTotals(file.lines);
          const state = totals.share >= 0.8 ? "ok" : totals.share >= 0.5 ? "slow" : "failing";
          return (
            <div
              key={file.path}
              style={{
                display: "grid",
                gridTemplateColumns: "16px minmax(110px, 1fr) 40px minmax(96px, 1.4fr)",
                alignItems: "center",
                gap: 10,
              }}
            >
              <FileTsIcon size={16} color="var(--mantine-color-dimmed)" />
              <Text ff="monospace" fz="xs" truncate title={file.path}>
                {file.path.slice(file.path.lastIndexOf("/") + 1)}{" "}
                <Text span inherit c="dimmed">
                  {file.path.slice(0, file.path.lastIndexOf("/"))}
                </Text>
              </Text>
              <Text
                fz="xs"
                fw={600}
                ta="right"
                style={{ color: paintCss(state), fontVariantNumeric: "tabular-nums" }}
              >
                {numbers.number(totals.share * 100, { max: 0 })}%
              </Text>
              <CoverageStrip
                label={file.path}
                lines={file.lines}
                lineCount={file.lineCount}
                selected={picked?.path === file.path ? picked.run.id : null}
                onSelect={(run) =>
                  setPicked(
                    run
                      ? { path: file.path, run, line: firstUncoveredLine(file.lines, run) }
                      : null,
                  )
                }
                actions={(run) => {
                  const line = firstUncoveredLine(file.lines, run);
                  return [
                    {
                      group: "primary",
                      label: `Open line ${line}`,
                      icon: ArrowSquareOutIcon,
                      onSelect: () => setPicked({ path: file.path, run, line }),
                    },
                  ];
                }}
              />
            </div>
          );
        })}
        <Group gap={6}>
          <Text fz="xs" c="dimmed">
            {picked
              ? `Would open ${picked.path}:${picked.line}`
              : "Click a strip to open the file at that line."}
          </Text>
        </Group>
      </Stack>
    </ChartCard>
  );
}

/** The coverage demos: one file in the code view, and strips for a list of files. */
export function CoverageDemo() {
  return (
    <>
      <Entry
        name="CoverageFile"
        from="@graffiti/charts/code-coverage/CoverageFile.tsx"
        wide
        purpose="Shows a source file with what its tests ran, in Pierre’s code view: each line’s number tinted green where the tests ran it, amber where they ran only some of its branches, and red where they never did, with missed and partly run lines washed behind the code. Lines that aren’t code stay plain. Hover a line for how many times it ran and its branches, click its number to pick it, and use the arrows, N and P, or the strip in the totals bar to step through what isn’t covered. Right-click a line for its own menu."
        props={[
          ["path, contents", "The file’s path, which picks its icon and language, and its text"],
          [
            "lines",
            "Each measured line: its number, covered, partial, or missed, its hits, and its branches",
          ],
          ["maxLines", "How many lines show before the code scrolls; 24 by default"],
          [
            "selected, initialSelected, onSelect",
            "The picked line or lines, as an id like 12 or 12-14, and the range handed back",
          ],
          ["actions", "A line’s own actions, like opening it on the code host"],
          ["chartActions", "The file’s own actions, in its ⋯ menu"],
        ]}
      >
        <Variant label="a file with gaps">
          <SettleCoverage />
        </Variant>
        <Variant label="short view">
          <SettleCoverage maxLines={12} />
        </Variant>
      </Entry>
      <Entry
        name="CoverageStrip"
        from="@graffiti/charts/code-coverage/CoverageStrip.tsx"
        purpose="A file’s coverage as one thin strip, top of the file at the left, small enough for a row in a list of files. Each run of lines is drawn as the worst line in it, so a single missed line shows in a file of thousands. Hover a run for its counts; click it, or press Enter on it, to open the file at its first line not covered."
        props={[
          ["label, card", "The file’s path, as its accessible name, or a card of its own"],
          ["lines, lineCount", "The measured lines, and how many lines the file has"],
          [
            "selected, initialSelected, onSelect",
            "The picked run, by its first line, and the run handed back",
          ],
          ["actions", "A run’s own actions, like opening the file at its first line not covered"],
          ["height, width", "8px tall and as wide as its parent by default"],
        ]}
      >
        <Variant label="in a list of files">
          <CoverageList />
        </Variant>
      </Entry>
    </>
  );
}
