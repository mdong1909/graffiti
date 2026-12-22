import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./fact-grid.module.css";

/** One row of a `FactGrid`: what the fact is, then the thing itself. */
export type Fact = {
  /** One or two words: "Owner", "Created". Each is used once in a grid. */
  label: string;
  /** The fact. With nothing known (`null`, `undefined`, `false`, `''`) its row is left out. */
  value: ReactNode;
  /** A 16px outline icon before the value, in the faintest colour of the row. */
  icon?: Icon;
  "data-testid"?: string;
};

/** Facts that answer one question, such as whose it is or when it happened. */
export type FactGroup = ReadonlyArray<Fact | null | false | undefined | "">;

/**
 * Gravity's fact grid: what's known about one thing, a labelled row each, for its page's side
 * column. Groups sit a little apart with no line or heading between them. Labels are small and
 * quiet; values are what's read. A row with no value is left out, and so is a group, or the whole
 * grid, with no rows.
 */
export const FactGrid = ({
  groups,
  className,
}: {
  groups: ReadonlyArray<FactGroup>;
  className?: string;
}) => {
  const shown = visibleFactGroups(groups);

  if (shown.length === 0) {
    return null;
  }

  return (
    <div className={className ? `${classes.grid} ${className}` : classes.grid} data-fact-grid>
      {shown.map((rows) => (
        <dl key={rows[0].label} className={classes.group}>
          {rows.map(({ label, value, icon: FactIcon, "data-testid": testId }) => (
            <div key={label} className={classes.row} data-testid={testId}>
              <dt className={classes.label}>{label}</dt>
              <dd className={classes.value}>
                {FactIcon && (
                  <span className={classes.icon}>
                    <FactIcon size={16} aria-hidden />
                  </span>
                )}
                <span className={classes.text}>{value}</span>
              </dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
  );
};

/** The groups a `FactGrid` draws: each without its empty facts, and none left empty. */
export const visibleFactGroups = (groups: ReadonlyArray<FactGroup>): Array<Array<Fact>> =>
  groups.flatMap((facts) => {
    const rows = facts.filter(
      (fact): fact is Fact => typeof fact === "object" && fact !== null && hasValue(fact.value),
    );

    return rows.length > 0 ? [rows] : [];
  });

const hasValue = (value: ReactNode) =>
  value !== null && value !== undefined && value !== false && value !== "";
