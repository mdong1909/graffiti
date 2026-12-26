import "@mantine/core/styles/ColorSwatch.layer.css";
import { ColorSwatch, Tooltip } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import type { ComponentPropsWithRef, CSSProperties, ReactNode } from "react";

import classes from "./ColorSwatchPicker.module.css";

/** Mantine's checkerboard, which shows through a swatch that isn't a solid color. */
const HIDDEN = { display: "none" } as const;

/** One of `ColorSwatchPicker`'s colors. */
export type ColorSwatchChoice = {
  /** The color, any CSS color, or null for a choice that isn't one (a default). */
  value: string | null;
  /** Its name, said by its tooltip and read out. */
  label: string;
  /** Drawn in place of the color, like a default's half-and-half chip. */
  background?: string;
};

/**
 * Picks a color from a row of round swatches, as radios: each is Mantine's `ColorSwatch` with
 * its name in a tooltip, and the picked one carries a check. `end` adds controls after the
 * swatches, like a swatch that opens a picker for any other color.
 */
export function ColorSwatchPicker({
  label,
  swatches,
  value,
  onChange,
  size = 22,
  columns,
  end,
}: {
  /** What the color is for; read out as the group's name. */
  label: string;
  swatches: ReadonlyArray<ColorSwatchChoice>;
  value: string | null;
  onChange: (value: string | null) => void;
  /** Each swatch's size in pixels: 22 inline, 32 in a picker of its own. */
  size?: number;
  /** A grid this many across, the same gap both ways; otherwise the row wraps. */
  columns?: number;
  end?: ReactNode;
}) {
  const current = value?.toLowerCase() ?? null;
  const style: CSSProperties & Record<`--swatch-${string}`, string | number> = {
    "--swatch-size": `${size}px`,
    ...(columns !== undefined && { "--swatch-columns": columns }),
  };
  return (
    <div
      className={classes.swatches}
      data-grid={columns !== undefined || undefined}
      style={style}
      role="radiogroup"
      aria-label={label}
    >
      {swatches.map((swatch) => {
        const picked = (swatch.value?.toLowerCase() ?? null) === current;
        return (
          <Tooltip key={swatch.label} label={swatch.label}>
            <ColorSwatch
              component="button"
              type="button"
              role="radio"
              aria-checked={picked}
              aria-label={swatch.label}
              color={swatch.value ?? "transparent"}
              size={size}
              withShadow={false}
              className={classes.swatch}
              data-default={swatch.value === null || undefined}
              {...(swatch.background !== undefined && {
                styles: { alphaOverlay: HIDDEN, colorOverlay: { background: swatch.background } },
              })}
              onClick={() => onChange(swatch.value)}
            >
              {picked && <CheckIcon size={Math.round(size * 0.5)} weight="bold" />}
            </ColorSwatch>
          </Tooltip>
        );
      })}
      {end}
    </div>
  );
}

/**
 * A swatch that isn't one of the colors, for `ColorSwatchPicker`'s `end`: the same size and
 * shape, holding an icon (a plus to pick any color) or the custom color once one is picked.
 */
export function ColorSwatchButton({
  label,
  color,
  picked = false,
  size = 22,
  children,
  ...props
}: {
  label: string;
  /** The color it shows, once it stands for one. */
  color?: string | null;
  picked?: boolean;
  size?: number;
  children?: ReactNode;
} & Omit<ComponentPropsWithRef<"button">, "color" | "children">) {
  return (
    <Tooltip label={label}>
      <ColorSwatch
        component="button"
        type="button"
        role="radio"
        aria-checked={picked}
        aria-label={label}
        color={color ?? "transparent"}
        size={size}
        withShadow={false}
        className={classes.swatch}
        data-empty={!color || undefined}
        {...(!color && { styles: { alphaOverlay: HIDDEN } })}
        {...props}
      >
        {picked ? <CheckIcon size={Math.round(size * 0.5)} weight="bold" /> : children}
      </ColorSwatch>
    </Tooltip>
  );
}
