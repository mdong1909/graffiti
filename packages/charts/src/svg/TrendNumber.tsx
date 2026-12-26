import "@mantine/core/styles/RollingNumber.layer.css";
import "@mantine/core/styles/Stat.layer.css";
import { numberFormats } from "@graffiti/shared/format/format.js";
import type { NumberFormats } from "@graffiti/shared/format/format.js";
import { tintText } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { PlaceholderText, usePlaceholder } from "@graffiti/ui/loading/Placeholder";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Card, Stat, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { EqualsIcon, LockSimpleIcon, TrendDownIcon, TrendUpIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";
import type { ReactElement, ReactNode } from "react";

import { valueExtent } from "../internal/scale.ts";
import { SparklinePlot } from "./internal/SparklinePlot.tsx";
import { Sparkline } from "./Sparkline.tsx";

import classes from "./TrendNumber.module.css";

/** What a number moved from, and how to read that. */
export interface TrendNumberChange {
  /** What it was, or null when nothing's kept to compare with. */
  readonly from: number | null;
  /** What it is, counted the way `from` was: over as much of the day, say. */
  readonly to: number;
  /** When it was that, after "than": "yesterday". Left out where the page already says. */
  readonly than?: string | undefined;
  /** Whether more of it is bad news, so a rise is red. Otherwise neither way has a color. */
  readonly worse?: boolean | undefined;
}

/** The line along a number's lower edge: how it got there. */
export interface TrendNumberLine {
  /** One value per point, oldest first. */
  readonly values: ReadonlyArray<number>;
  /** The same points a period before, dashed behind it. */
  readonly before?: ReadonlyArray<number> | undefined;
  /** How many points at the end are still filling, so a fall there isn't one. */
  readonly filling?: number | undefined;
  /** What the line shows, for screen readers: "Agents working today". */
  readonly label: string;
  /** What one point says when it's pointed at or stepped to. */
  readonly describe: (index: number) => string;
}

/** Which way a number moved, and in words by how much. */
export interface TrendNumberMove {
  readonly way: "up" | "down" | "level";
  readonly words: string;
}

/** Closer than this to what it was reads as the same. */
const LEVEL = 0.03;

/** How tall the line is. */
const LINE_HEIGHT = 44;

/** How a number moved from what it was. */
export function trendChange(
  { from, to, than }: TrendNumberChange & { readonly from: number },
  numbers: Pick<NumberFormats, "number">,
): TrendNumberMove {
  const by = from === 0 ? (to === 0 ? 0 : null) : to / from - 1;
  if (by === null) {
    return {
      way: "up",
      words: than
        ? fbs(
            ["Up from 0 ", fbs.param("than", than)],
            "Under a number that was 0 before; than is when, like yesterday",
          )
        : fbs("Up from 0", "Under a number that was 0 the period before"),
    };
  }
  if (Math.abs(by) < LEVEL) {
    return {
      way: "level",
      words: than
        ? fbs(
            ["Same as ", fbs.param("than", than)],
            "Under a number that hardly moved; than is what it's compared with, like yesterday",
          )
        : fbs("Same as before", "Under a number that hardly moved since the period before"),
    };
  }
  if (by >= 2) {
    const times = numbers.number(by + 1, { max: 0 });
    return {
      way: "up",
      words: than
        ? fbs(
            [fbs.param("times", times), "× as much as ", fbs.param("than", than)],
            "Under a number that grew several times over; than is what it's compared with, like yesterday",
          )
        : fbs(
            [fbs.param("times", times), "× as much"],
            "Under a number that grew several times over since the period before",
          ),
    };
  }
  const percent = numbers.number(Math.abs(by) * 100, { max: 0 });
  if (by > 0) {
    return {
      way: "up",
      words: than
        ? fbs(
            [fbs.param("percent", percent), "% more than ", fbs.param("than", than)],
            "Under a number that rose; than is what it's compared with, like yesterday",
          )
        : fbs(
            [fbs.param("percent", percent), "% more"],
            "Under a number that rose since the period before",
          ),
    };
  }
  return {
    way: "down",
    words: than
      ? fbs(
          [fbs.param("percent", percent), "% less than ", fbs.param("than", than)],
          "Under a number that fell; than is what it's compared with, like yesterday",
        )
      : fbs(
          [fbs.param("percent", percent), "% less"],
          "Under a number that fell since the period before",
        ),
  };
}

const WAY_ICONS = { up: TrendUpIcon, down: TrendDownIcon, level: EqualsIcon } as const;

function Change({ change }: { change: TrendNumberChange }): ReactElement {
  const numbers = numberFormats(useTimeClock().region);
  const { from } = change;
  if (from === null) {
    return (
      <Text size="xs" c="dimmed" className={classes.change}>
        <LockSimpleIcon size={14} />
        {fbs("Nothing kept before this", "Under a number with no earlier one to compare it with")}
      </Text>
    );
  }
  const { way, words } = trendChange({ ...change, from }, numbers);
  const ChangeIcon = WAY_ICONS[way];
  const color =
    way === "level" || !change.worse ? "dimmed" : way === "up" ? "red" : ("positive" as const);
  return (
    <Text size="xs" fw={500} c={color} className={classes.change}>
      <ChangeIcon size={14} weight="bold" />
      {words}
    </Text>
  );
}

/**
 * One number with its trend, as a tile: what it is, how much, whether that's more or less than
 * before (`change`), and the line along its lower edge that got it there. Give a row of them equal
 * columns. Where there's nothing to compare with yet, `children` say something else about it, and
 * one with no history leaves `line` out.
 *
 * With `onPick` the tile is a button, for a page whose chart draws the number picked, and its line
 * is only drawn. Otherwise the line reads out each point, as `Sparkline` does.
 *
 * `value` is undefined inside a `Placeholder` while it isn't known: the tile keeps its size.
 */
export function TrendNumber({
  name,
  icon: NameIcon,
  color,
  value,
  change,
  children,
  line,
  picked = false,
  onPick,
}: {
  name: string;
  icon: Icon;
  color: ToolColor | "gray";
  /** How much, as it reads: "61.8M". */
  value: string | undefined;
  change?: TrendNumberChange | undefined;
  children?: ReactNode;
  line?: TrendNumberLine | undefined;
  /** Whether it's the one the page's chart draws. */
  picked?: boolean | undefined;
  onPick?: (() => void) | undefined;
}): ReactElement {
  const waiting = usePlaceholder() && value === undefined;
  const inside = (
    <>
      <span className={classes.name}>
        <NameIcon size={16} color={tintText(color)} className={classes.icon} />
        <Text span size="sm" fw={500} lh={1.3}>
          {name}
        </Text>
      </span>
      <Stat size="sm" className={classes.stat}>
        <Stat.Value>
          <PlaceholderText width="2ch">{value}</PlaceholderText>
        </Stat.Value>
      </Stat>
      {waiting ? (
        <Text size="xs">
          <PlaceholderText width="60%" />
        </Text>
      ) : (
        <>
          {change && <Change change={change} />}
          {children}
        </>
      )}
      {waiting ? (
        <div className={classes.line}>
          <div style={{ height: LINE_HEIGHT }} />
        </div>
      ) : (
        line && (
          <div className={classes.line}>
            {onPick ? (
              <div className={classes.drawn} style={{ height: LINE_HEIGHT }}>
                <SparklinePlot
                  data={line.values}
                  color={color}
                  max={valueExtent([...line.values, ...(line.before ?? [])])[1]}
                  domain={[0, Math.max(0, line.values.length - 1)]}
                  inset={0}
                  before={line.before}
                  filling={line.filling}
                  area={false}
                />
              </div>
            ) : (
              <Sparkline
                data={line.values}
                color={color}
                width="100%"
                height={LINE_HEIGHT}
                flush
                before={line.before}
                filling={line.filling}
                area={false}
                label={line.label}
                describe={line.describe}
              />
            )}
          </div>
        )
      )}
    </>
  );
  return onPick ? (
    <Card
      component="button"
      type="button"
      className={classes.tile}
      padding="sm"
      data-picked={picked || undefined}
      aria-pressed={picked}
      onClick={onPick}
    >
      {inside}
    </Card>
  ) : (
    <Card className={classes.tile} padding="sm">
      {inside}
    </Card>
  );
}
