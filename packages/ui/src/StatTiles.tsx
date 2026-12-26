import "@mantine/core/styles/RollingNumber.layer.css";
import "@mantine/core/styles/Stat.layer.css";
import { tintText } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { Card, Stat } from "@mantine/core";
import type { CSSProperties } from "react";

import { PlaceholderText, usePlaceholder } from "./loading/Placeholder.tsx";
import { scrollBehavior } from "./theme/reducedMotion.ts";

import classes from "./StatTiles.module.css";

/** One tile: how many are in a group, and the element its list starts at. */
export type StatTile = {
  id: string;
  label: string;
  /** `undefined` inside a `Placeholder` while it isn't known: a short bar. */
  count: number | undefined;
  color: ToolColor | "gray";
  /** The id of the element the tile scrolls to: the group's section. */
  target: string;
};

type TilesVars = CSSProperties & Record<"--tiles-columns" | "--tiles-phone-columns", number>;

/**
 * How many are in each group, as a row of tiles over the lists (what needs attention in
 * Tickets). A tile with any jumps to its group; an empty one stays, dimmed, so the row always
 * reads the same way. Where they have no room for one row, as on a phone, they get rows of three when the tiles divide by three, otherwise two, where
 * an odd one fills the last row.
 *
 * Each tile is Mantine's `Stat` inside a `Card` rendered as the button, so its edge, corner, and
 * numbers come from the theme; `StatTiles.module.css` only lays out the grid and adds hover.
 * Inside a `Placeholder` the labels draw for real and each count not known yet is a bar.
 */
export function StatTiles({ tiles }: { tiles: ReadonlyArray<StatTile> }) {
  const placeholder = usePlaceholder();
  const phoneColumns = tiles.length % 3 === 0 ? 3 : 2;
  const odd = tiles.length % phoneColumns !== 0;
  const style: TilesVars = {
    "--tiles-columns": tiles.length,
    "--tiles-phone-columns": phoneColumns,
  };
  return (
    <div className={classes.frame}>
      <div className={classes.tiles} style={style} data-odd={odd || undefined}>
        {tiles.map((tile) => {
          const empty = tile.count === 0 || tile.count === undefined;
          return (
            <Card
              key={tile.id}
              component="button"
              type="button"
              padding="sm"
              className={classes.tile}
              disabled={empty}
              onClick={() =>
                document
                  .getElementById(tile.target)
                  ?.scrollIntoView({ behavior: scrollBehavior(), block: "start" })
              }
            >
              <Stat size="sm">
                {/* The number carries the group's color, so each tile reads as its group. */}
                <Stat.Value c={empty ? "dimmed" : tintText(tile.color)}>
                  {placeholder ? (
                    <PlaceholderText width="2ch">{tile.count}</PlaceholderText>
                  ) : (
                    tile.count
                  )}
                </Stat.Value>
                <Stat.Label>{tile.label}</Stat.Label>
              </Stat>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
