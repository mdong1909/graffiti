import { SimpleGrid, UnstyledButton } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { ChoiceField } from "./ChoiceField.tsx";

import classes from "./ChoiceTiles.module.css";

/** One of `ChoiceTiles`' options. */
export type ChoiceTile<T extends string> = {
  value: T;
  label: string;
  /** The option drawn as what it gives: a small page in a theme, a color mode. */
  preview: ReactNode;
  icon?: Icon | undefined;
  /** Opens under the tiles while this one is picked, joined to it, like a custom color's editor. */
  detail?: ReactNode | undefined;
};

/**
 * Picks one of a few options drawn as small previews of what each gives, like themes and color
 * modes. Its label marks a change from `resetTo` and offers to put it back (`ChoiceField`). An
 * option with a `detail` opens it under the grid while picked, joined to its tile.
 */
export function ChoiceTiles<T extends string>({
  label,
  value,
  onChange,
  resetTo,
  options,
  columns,
  maw,
}: {
  label: string;
  value: T;
  onChange: (next: T) => void;
  /** The default, which the reset puts back. */
  resetTo: T;
  options: ReadonlyArray<ChoiceTile<T>>;
  /** Tiles per row: one number, or one for phones and one from `sm` up. */
  columns: number | { base: number; sm: number };
  maw?: number | undefined;
}) {
  const at = options.findIndex((option) => option.value === value);
  const detail = options[at]?.detail;
  // Which row edge the picked tile sits on, at each width: its detail squares that corner off.
  const [base, sm] = typeof columns === "number" ? [columns, columns] : [columns.base, columns.sm];
  return (
    <ChoiceField
      label={label}
      changed={value !== resetTo}
      resetLabel={options.find((option) => option.value === resetTo)?.label}
      onReset={() => onChange(resetTo)}
    >
      <SimpleGrid
        cols={columns}
        spacing={8}
        maw={maw}
        role="radiogroup"
        aria-label={label}
        className={`${classes.root} ${classes.grid}`}
      >
        {options.map((option, index) => {
          const selected = index === at;
          return (
            <UnstyledButton
              key={option.value}
              role="radio"
              aria-checked={selected}
              className={classes.tile}
              data-selected={selected || undefined}
              data-joined={(selected && detail !== undefined) || undefined}
              onClick={() => onChange(option.value)}
            >
              {option.preview}
              <div className={classes.name}>
                {option.icon && <option.icon size={14} aria-hidden />}
                <span>{option.label}</span>
              </div>
            </UnstyledButton>
          );
        })}
        {detail !== undefined && (
          <div
            className={classes.detail}
            data-first={at % base === 0 || undefined}
            data-last={at % base === base - 1 || undefined}
            data-sm-first={at % sm === 0 || undefined}
            data-sm-last={at % sm === sm - 1 || undefined}
          >
            {detail}
          </div>
        )}
      </SimpleGrid>
    </ChoiceField>
  );
}
