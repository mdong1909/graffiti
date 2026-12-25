import { Button, Menu } from "@mantine/core";
import { CaretDownIcon, XIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { TimeWindow } from "./TimeWindow.tsx";
import type { ListWindow } from "./TimeWindow.tsx";

import classes from "./FilterButtons.module.css";

export type FilterButtonOption = {
  value: string;
  label: string;
  /** How many things it has; as text where the count stops early, "10,000+". */
  count?: number | string;
};

type FilterButtonProps = {
  /** What it narrows by: "Status". */
  label: string;
  icon: Icon;
  options: ReadonlyArray<FilterButtonOption>;
  /** What's picked; empty for all. */
  value: ReadonlyArray<string>;
  onChange: (value: ReadonlyArray<string>) => void;
  /** Several can be picked, so the menu stays open. */
  isMultiple?: boolean;
};

type FilterButtonsProps<Window extends ListWindow> = {
  filters: ReadonlyArray<FilterButtonProps>;
  /** Left out for a list that isn't narrowed by date. */
  dates?: {
    /** The windows on offer. */
    presets: ReadonlyArray<Window>;
    value: Window;
    onChange: (window: Window) => void;
  };
};

/**
 * Narrows a list with a named button for each filter, which says what's picked, and its dates at the
 * end. Goes in a toolbar that wraps: on a phone the dates come first, beside the page's own button, and
 * the filters take the row below. For up to three filters and no search; past that use `ListFilters`.
 */
export const FilterButtons = <Window extends ListWindow>({
  filters,
  dates,
}: FilterButtonsProps<Window>) => (
  <div className={classes.root} data-dateless={!dates || undefined}>
    <div className={classes.filters}>
      {filters.map((filter) => (
        <FilterButton key={filter.label} {...filter} />
      ))}
    </div>
    {dates && (
      <div className={classes.dates}>
        <TimeWindow choices={dates.presets} value={dates.value} onChange={dates.onChange} />
      </div>
    )}
  </div>
);

const FilterButton = ({
  label,
  icon: Glyph,
  options,
  value,
  onChange,
  isMultiple = false,
}: FilterButtonProps) => {
  const toggle = (option: string) => {
    if (value.includes(option)) {
      onChange(value.filter((each) => each !== option));
      return;
    }

    onChange(isMultiple ? [...value, option] : [option]);
  };

  return (
    <Menu position="bottom-start">
      <Menu.Target>
        <Button
          variant="default"
          className={classes.button}
          data-picked={value.length > 0 || undefined}
          leftSection={<Glyph size={16} />}
          rightSection={<CaretDownIcon size={14} />}
        >
          {getButtonText(label, options, value)}
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {options.map((option) => (
          <Menu.CheckboxItem
            key={option.value}
            checked={value.includes(option.value)}
            onChange={() => toggle(option.value)}
            closeMenuOnClick={!isMultiple}
            rightSection={
              option.count !== undefined && <span className={classes.count}>{option.count}</span>
            }
          >
            {option.label}
          </Menu.CheckboxItem>
        ))}
        {value.length > 0 && (
          <>
            <Menu.Divider />
            <Menu.Item
              leftSection={<XIcon size={14} />}
              closeMenuOnClick
              onClick={() => onChange([])}
            >
              Clear
            </Menu.Item>
          </>
        )}
      </Menu.Dropdown>
    </Menu>
  );
};

/** Something picked can be missing from the options, like a sender who has left, and still narrows the list. */
const getButtonText = (
  label: string,
  options: ReadonlyArray<FilterButtonOption>,
  value: ReadonlyArray<string>,
) => {
  if (value.length === 0) {
    return label;
  }

  const only = value.length === 1 && options.find((option) => option.value === value[0]);

  return `${label}: ${only ? only.label : `${value.length} picked`}`;
};
