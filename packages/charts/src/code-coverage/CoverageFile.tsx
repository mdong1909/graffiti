import { numberFormats } from "@graffiti/shared/format/format.js";
import type { Action } from "@graffiti/ui/actions";
import { ActionsButton } from "@graffiti/ui/ActionsButton";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { CopyButton } from "@graffiti/ui/CopyButton";
import { CodeButton } from "@graffiti/ui/markdown/CodeButton";
import { CodeFrame } from "@graffiti/ui/markdown/CodeFrame";
import { CodeHeader } from "@graffiti/ui/markdown/CodeHeader";
import { FILL, gutterCss, usePierreCodeOptions } from "@graffiti/ui/markdown/pierre";
import { scrollBehavior } from "@graffiti/ui/theme/reducedMotion";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { VisuallyHidden } from "@mantine/core";
import { ArrowDownIcon, ArrowRightIcon, ArrowUpIcon, XIcon } from "@phosphor-icons/react";
import { File } from "@pierre/diffs/react";
import { useInsertionEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";

import { ChartTooltip } from "../ChartTooltip.tsx";
import { copyAction } from "../core/actions.ts";
import { formatCount, formatPercent } from "../core/format.ts";
import { paintCss } from "../core/paint.ts";
import {
  coverageCss,
  coverageTotals,
  firstUncoveredLine,
  nextUncovered,
  uncoveredRanges,
} from "./coverage.ts";
import type { CoverageLine, CoverageState } from "./coverage.ts";
import {
  COVERAGE_WORDS,
  CoverageStrip,
  coveragePaint,
  coverageSentence,
  lineRangeLabel,
  uncoveredText,
} from "./CoverageStrip.tsx";

import classes from "./CoverageFile.module.css";

export type { CoverageLine, CoverageState } from "./coverage.ts";

export interface CoverageFileProps {
  /** The file's path: its header, its icon by extension, and its language. */
  path: string;
  contents: string;
  /** The lines the coverage report measured; the rest aren't code. */
  lines: ReadonlyArray<CoverageLine>;
  /** How many lines show before the code scrolls; 24 by default. */
  maxLines?: number | undefined;
  /** The picked line or lines' id ("12", or "12-14"), when the caller keeps it; the file keeps its own otherwise. */
  selected?: string | null | undefined;
  /** The line or lines picked to start with, when the file keeps its own pick. */
  initialSelected?: string | null | undefined;
  /** Told the line or lines picked, by a line's number, the strip, or N and P; null when the pick clears. */
  onSelect?: ((range: CoverageRange | null) => void) | undefined;
  /** The app's own items for a line's menu, like Open in the editor. */
  actions?: ((line: number) => ReadonlyArray<Action>) | undefined;
  /** The app's own items for the file's ⋯ menu, like Open the test that covers it. */
  chartActions?: (() => ReadonlyArray<Action>) | undefined;
}

/**
 * The line or lines picked in a `CoverageFile`. Its id is the line ("12") or the first and last
 * joined by a hyphen ("12-14"), as a line reference ends: `selected` takes it.
 */
export interface CoverageRange {
  readonly id: string;
  readonly from: number;
  readonly to: number;
}

/** A line's or a range's place in the code view, as Pierre takes it. */
interface LineRange {
  start: number;
  end: number;
}

/** A range's id: "12", or "12-14". */
function lineRangeId(range: LineRange): string {
  return range.start === range.end ? `${range.start}` : `${range.start}-${range.end}`;
}

/** The range an id names, or null for none. */
function lineRangeOf(id: string | null | undefined): LineRange | null {
  if (!id) {
    return null;
  }
  const [start = "", end = start] = id.split("-");
  const from = Number(start);
  const to = Number(end);
  return Number.isInteger(from) && Number.isInteger(to)
    ? { start: Math.min(from, to), end: Math.max(from, to) }
    : null;
}

/** The hovered line and the bottom right of its number, which its tooltip sits beside, in the code area's pixels. */
interface HoveredLine {
  line: number;
  x: number;
  y: number;
}

/**
 * How tall `lines` lines of Pierre's code are, with its padding: the height its view keeps before
 * it draws, so the page doesn't move when it does (`codeHeight` in @graffiti/ui/markdown).
 */
function codeHeight(lines: number): string {
  return `calc(${lines} * var(--graffiti-code-font-size) * 1.6 + 24px)`;
}

/** The element of line `line` inside Pierre's shadow root under `scroller`, once it's drawn. */
function lineElement(scroller: HTMLElement, line: number): HTMLElement | null {
  const host = [...scroller.querySelectorAll("*")].find((element) => element.shadowRoot);
  return host?.shadowRoot?.querySelector<HTMLElement>(`[data-line="${line}"]`) ?? null;
}

/**
 * A source file in Pierre's code view with each line's coverage in the gutter: green where the
 * tests ran it, amber where they ran only some of its branches, red where they never did, and
 * plain where it isn't code. Hovering a line shows how many times it ran; the header bar adds the
 * file up, with its `CoverageStrip` to jump through it.
 */
export function CoverageFile({
  path,
  contents,
  lines,
  maxLines = 24,
  selected,
  initialSelected,
  onSelect,
  actions,
  chartActions,
}: CoverageFileProps): ReactElement {
  const clock = useTimeClock();
  const numbers = numberFormats(clock.region);
  const count = (value: number) => numbers.number(value);
  const percent = (share: number) => formatPercent(share, clock.region);
  const base = usePierreCodeOptions();
  const scroller = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<HoveredLine | null>(null);
  const [ownPicked, setOwnPicked] = useState(() => lineRangeOf(initialSelected));
  const picked = selected === undefined ? ownPicked : lineRangeOf(selected);
  const setPicked = (range: LineRange | null) => {
    setOwnPicked(range);
    onSelect?.(range ? { id: lineRangeId(range), from: range.start, to: range.end } : null);
  };
  // Pierre's options stay the same ones across renders (it draws the file again otherwise), so
  // its line picks reach the latest `onSelect` through this. Pierre also reports the lines it's
  // given as picked, from its own layout effect, which aren't a new pick: an insertion effect runs
  // before it, so the comparison sees the lines it was given.
  const pickLines = useRef(setPicked);
  useInsertionEffect(() => {
    pickLines.current = (range) => {
      if (range?.start !== picked?.start || range?.end !== picked?.end) {
        setPicked(range);
      }
    };
  });

  const text = contents.replace(/\n$/, "");
  const lineCount = text.split("\n").length;
  const byLine = useMemo(() => new Map(lines.map((each) => [each.line, each])), [lines]);
  const totals = useMemo(() => coverageTotals(lines), [lines]);
  const places = useMemo(() => uncoveredRanges(lines).length, [lines]);
  const css = useMemo(
    () => [base.unsafeCSS, gutterCss(lineCount), coverageCss(lines)].join("\n"),
    [base.unsafeCSS, lineCount, lines],
  );
  const uncovered = uncoveredText(lines);
  const summary = coverageSentence(totals, places, count, percent);
  // Pierre draws the whole file again whenever its options aren't the same ones, so they're made
  // once for the file and its look, never on hover.
  const file = useMemo(() => ({ name: path, contents: text }), [path, text]);
  const options = useMemo(
    () => ({
      ...base,
      unsafeCSS: css,
      overflow: "scroll" as const,
      enableLineSelection: true,
      lineHoverHighlight: "both" as const,
      onLineSelected: (range: LineRange | null) =>
        pickLines.current(
          range
            ? { start: Math.min(range.start, range.end), end: Math.max(range.start, range.end) }
            : null,
        ),
      onLineEnter: ({
        lineNumber,
        numberElement,
      }: {
        lineNumber: number;
        numberElement: HTMLElement;
      }) => {
        const box = area.current?.getBoundingClientRect();
        if (!box) {
          return;
        }
        const number = numberElement.getBoundingClientRect();
        setHovered({ line: lineNumber, x: number.right - box.left, y: number.bottom - box.top });
      },
      onLineLeave: () => setHovered(null),
    }),
    [base, css],
  );
  const fileStyle = useMemo(
    () => ({ ...FILL, minHeight: codeHeight(Math.min(lineCount, maxLines)) }),
    [lineCount, maxLines],
  );

  const goTo = (line: number) => {
    setPicked({ start: line, end: line });
    const element = scroller.current;
    const target = element && lineElement(element, line);
    if (element && target) {
      const offset = target.getBoundingClientRect().top - element.getBoundingClientRect().top;
      element.scrollTo({
        top: element.scrollTop + offset - element.clientHeight / 3,
        behavior: scrollBehavior(),
      });
    }
  };
  const from = picked?.start ?? hovered?.line ?? 0;
  const next = nextUncovered(lines, from, 1);
  const previous = nextUncovered(lines, from === 0 ? lineCount + 1 : from, -1);
  const step = (direction: 1 | -1) => {
    const line = direction === 1 ? next : previous;
    if (line !== null) {
      goTo(line);
    }
  };

  const times = (hits: number) =>
    hits === 1 ? "once" : `${formatCount(hits, clock.region)} times`;

  const lineMenu = (): ReadonlyArray<Action> => {
    const line = hovered?.line;
    if (line === undefined) {
      return [];
    }
    return [
      ...(next !== null && next !== line
        ? [
            {
              group: "primary" as const,
              label: "Go to the next line not covered",
              icon: ArrowDownIcon,
              onSelect: () => goTo(nextUncovered(lines, line, 1) ?? line),
            },
          ]
        : []),
      ...(previous !== null && previous !== line
        ? [
            {
              group: "primary" as const,
              label: "Go to the previous line not covered",
              icon: ArrowUpIcon,
              onSelect: () => goTo(nextUncovered(lines, line, -1) ?? line),
            },
          ]
        : []),
      ...(actions?.(line) ?? []),
      copyAction("line reference", `${path}:${line}`),
    ];
  };
  const fileMenu = (): ReadonlyArray<Action> => [
    ...(next !== null
      ? [
          {
            group: "primary" as const,
            label: "Go to the first line not covered",
            icon: ArrowDownIcon,
            onSelect: () => goTo(nextUncovered(lines, 0, 1) ?? 1),
          },
        ]
      : []),
    ...(chartActions?.() ?? []),
    copyAction("path", path),
    ...(uncovered ? [copyAction("lines not covered", `${path}: ${uncovered}`)] : []),
  ];

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    if (event.key === "n" || event.key === "p") {
      event.preventDefault();
      step(event.key === "n" ? 1 : -1);
    } else if (event.key === "Escape" && picked) {
      event.preventDefault();
      setPicked(null);
    }
  };

  const tipLine = hovered ? byLine.get(hovered.line) : undefined;
  const pickedWords = picked ? pickedSentence(picked, byLine, times, count) : null;
  const pickedState =
    picked && picked.start === picked.end ? byLine.get(picked.start)?.state : undefined;

  return (
    <ContextMenu actions={fileMenu} label={path}>
      <CodeFrame>
        <CodeHeader
          file={path}
          label={path}
          mono
          extra={
            <span
              className={classes.share}
              style={{ color: paintCss(coveragePaint(shareState(totals.share))) }}
            >
              {percent(totals.share)}
            </span>
          }
        >
          <CodeButton
            label="Previous line not covered (P)"
            disabled={previous === null}
            onClick={() => step(-1)}
          >
            <ArrowUpIcon size={14} />
          </CodeButton>
          <CodeButton
            label="Next line not covered (N)"
            disabled={next === null}
            onClick={() => step(1)}
          >
            <ArrowDownIcon size={14} />
          </CodeButton>
          <CopyButton value={contents} label="Copy" size="sm" />
          <ActionsButton actions={fileMenu} label="File options" size="sm" />
        </CodeHeader>
        <div className={classes.totals}>
          {(["covered", "partial", "missed"] as const).map((state) => (
            <span key={state} className={classes.count}>
              <span
                className={classes.dot}
                style={{ background: paintCss(coveragePaint(state)) }}
              />
              <strong>{count(totals[state])}</strong>
              {state === "partial" ? "partly" : state}
            </span>
          ))}
          {totals.branches ? (
            <span className={classes.count}>
              <strong>
                {count(totals.branches.covered)} of {count(totals.branches.total)}
              </strong>
              branches
            </span>
          ) : null}
          <div className={classes.strip}>
            <CoverageStrip
              label={path}
              lines={lines}
              lineCount={lineCount}
              selected={null}
              onSelect={(run) => {
                if (run) {
                  goTo(firstUncoveredLine(lines, run));
                }
              }}
              actions={(run) => [
                {
                  group: "primary",
                  label: `Go to line ${firstUncoveredLine(lines, run)}`,
                  icon: ArrowRightIcon,
                  onSelect: () => goTo(firstUncoveredLine(lines, run)),
                },
              ]}
            />
          </div>
        </div>
        <ContextMenu actions={lineMenu} label={hovered ? `Line ${hovered.line}` : undefined}>
          <div ref={area} className={classes.code}>
            <div
              ref={scroller}
              className={classes.scroller}
              style={{ maxHeight: codeHeight(maxLines) }}
              tabIndex={0}
              role="region"
              aria-label={`${path}, with its coverage. N and P go to the next and previous line not covered.`}
              onKeyDown={onKeyDown}
              onScroll={() => setHovered(null)}
            >
              <File<undefined>
                file={file}
                options={options}
                selectedLines={picked}
                style={fileStyle}
              />
            </div>
            {hovered && tipLine ? (
              <ChartTooltip
                at={{ x: hovered.x, y: hovered.y }}
                relativeTo={area}
                label={`Line ${hovered.line}`}
                items={[
                  {
                    id: "state",
                    label: COVERAGE_WORDS[tipLine.state],
                    value: tipLine.hits === 0 ? "Never ran" : `Ran ${times(tipLine.hits)}`,
                    color: paintCss(coveragePaint(tipLine.state)),
                  },
                  ...(tipLine.branches
                    ? [
                        {
                          id: "branches",
                          label: "Branches",
                          value: `${count(tipLine.branches.covered)} of ${count(tipLine.branches.total)} ran`,
                        },
                      ]
                    : []),
                ]}
              />
            ) : null}
          </div>
        </ContextMenu>
        {picked && pickedWords ? (
          <div className={classes.picked}>
            {pickedState ? (
              <span
                className={classes.dot}
                style={{ background: paintCss(coveragePaint(pickedState)) }}
              />
            ) : null}
            <span className={classes.pickedWords} aria-live="polite">
              <strong>{lineRangeLabel(picked.start, picked.end)}</strong> {pickedWords}
            </span>
            <CopyButton
              value={`${path}:${picked.start === picked.end ? picked.start : `${picked.start}-${picked.end}`}`}
              label="Copy line reference"
              size="sm"
            />
            <CodeButton label="Clear (Esc)" onClick={() => setPicked(null)}>
              <XIcon size={14} />
            </CodeButton>
          </div>
        ) : null}
        <VisuallyHidden>
          {summary}
          {uncovered ? ` Lines not covered: ${uncovered}.` : ""}
        </VisuallyHidden>
      </CodeFrame>
    </ContextMenu>
  );
}

/** A share's state, for the percentage's color: green from 80%, amber from 50%, red under. */
function shareState(share: number): CoverageState {
  return share >= 0.8 ? "covered" : share >= 0.5 ? "partial" : "missed";
}

/** What the picked line or lines did: "ran 12 times, and 1 of its 2 branches." or "3 missed, 2 covered." */
function pickedSentence(
  picked: LineRange,
  byLine: ReadonlyMap<number, CoverageLine>,
  times: (hits: number) => string,
  count: (value: number) => string,
): string {
  if (picked.start === picked.end) {
    const each = byLine.get(picked.start);
    if (!each) {
      return "isn’t code the tests can run.";
    }
    if (each.hits === 0) {
      return "never ran.";
    }
    const branches = each.branches
      ? `, and ${count(each.branches.covered)} of its ${count(each.branches.total)} branches`
      : "";
    return `ran ${times(each.hits)}${branches}.`;
  }
  const counts: Record<CoverageState, number> = { covered: 0, partial: 0, missed: 0 };
  for (let line = picked.start; line <= picked.end; line++) {
    const each = byLine.get(line);
    if (each) {
      counts[each.state] += 1;
    }
  }
  const parts = (["missed", "partial", "covered"] as const).flatMap((state) =>
    counts[state] > 0 ? [`${count(counts[state])} ${COVERAGE_WORDS[state].toLowerCase()}`] : [],
  );
  return parts.length > 0 ? `${parts.join(", ")}.` : "aren’t code the tests can run.";
}
