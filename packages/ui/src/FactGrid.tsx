import type { PointerEvent, ReactNode } from "react";

import { PlaceholderText, usePlaceholder } from "./loading/Placeholder.tsx";
import { TimePlace } from "./timePlace.ts";

import classes from "./FactGrid.module.css";

/** One row of a `FactGrid`: what the fact is, then the thing itself. */
export interface LabeledFact {
  /** One or two words: "Lead", "Based in". Each is used once in a grid. */
  label: string;
  /**
   * A value led by its mark: `PersonName`, `TeamName mark`, `TeamPlaceLine`, or a `PageFact`. With
   * nothing known (`null`, `false`) its row is left out; `undefined` inside a `Placeholder` (not
   * known yet) draws a bar.
   */
  value: ReactNode;
  /** The row's `data-tour` name, for a tour that points at it. */
  tour?: string | undefined;
}

/** Facts that answer one question, like who to ask; one listed as nothing is left out. */
export type FactGroup = ReadonlyArray<LabeledFact | null | false | "" | undefined>;

/**
 * What's known about one thing, a labeled row each, for its page's side column. Its facts come in
 * groups with a little room between them and no line or heading: whose it is, then where and when,
 * then how to reach it. Labels are small and quiet, and values are what's read. Every value starts
 * at the same edge, behind a mark of one size, so the column scans straight down: inside it a
 * `PageFact`, `PersonName`, and `TeamName` take the same 20px slot, 8px gap, and single line,
 * whatever they are elsewhere, and a time has its clock or calendar there without repeating the
 * label. What only adds to a value ("7h ahead") is a `FactDetail`. A value
 * cut short says it all on hover. A row whose value turns out to draw nothing, like an
 * availability line, goes, and so does a group, or a grid, with no rows.
 *
 * ```tsx
 * <FactGrid
 *   groups={[
 *     [{ label: "Lead", value: <PersonName person={team.lead} /> }],
 *     [{ label: "Based in", value: <TeamPlaceLine place={team.place} /> }],
 *   ]}
 * />
 * ```
 */
export function FactGrid({ groups }: { groups: ReadonlyArray<FactGroup> }) {
  const placeholder = usePlaceholder();
  const shown = groups
    .map((facts) =>
      facts.filter((fact): fact is LabeledFact => {
        const value = fact ? fact.value : null;
        return value !== null && value !== false && (value !== undefined || placeholder);
      }),
    )
    .filter((rows) => rows.length > 0);
  return shown.length === 0 ? null : (
    <div className={classes.grid} data-fact-grid>
      {shown.map((rows) => (
        <dl key={rows[0]?.label} className={classes.group}>
          {rows.map(({ label, value, tour }) => (
            <div key={label} className={classes.row} data-tour={tour}>
              <dt>
                <span className={classes.label}>{label}</span>
              </dt>
              <dd onPointerEnter={nameWhenCut}>
                <TimePlace value="fact">
                  {value === undefined ? <PlaceholderText width={120} /> : value}
                </TimePlace>
              </dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
  );
}

/** Says a value in full while pointed at, when its line is too narrow for it. */
function nameWhenCut({ currentTarget: value }: PointerEvent<HTMLElement>): void {
  const cut = [...value.querySelectorAll("*")].some(
    (part) =>
      part.clientWidth > 0 &&
      part.scrollWidth > part.clientWidth &&
      getComputedStyle(part).textOverflow === "ellipsis",
  );
  if (cut) {
    value.title = value.textContent;
  } else {
    value.removeAttribute("title");
  }
}
