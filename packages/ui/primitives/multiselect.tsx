import { CloseButton, Combobox, Pill, PillsInput, useCombobox } from "@mantine/core";
import * as React from "react";

import { matchesSearch } from "../lib/search-match";
import { FLOATING_Z_INDEX } from "./floating";
import { SearchEmpty, SearchOption } from "./search-list";

import classes from "./multiselect.module.css";

export type Option = {
  value: string;
  label: string;
  disable?: boolean;
  /** Picked for good: it has no remove button and Backspace skips it. */
  fixed?: boolean;
};

type MultiSelectProps = {
  value?: Array<Option>;
  /** What can be picked when `options` is not given. */
  defaultOptions?: Array<Option>;
  options?: Array<Option>;
  placeholder?: string;
  /** The field's accessible name, when the placeholder doesn't say enough. */
  label?: string;
  /** Shown in place of the options while they load. */
  loadingIndicator?: React.ReactNode;
  /** Shown when nothing is left to pick. */
  emptyIndicator?: React.ReactNode;
  onChange?: (options: Array<Option>) => void;
  maxSelected?: number;
  onMaxSelected?: (maxLimit: number) => void;
  hidePlaceholderWhenSelected?: boolean;
  disabled?: boolean;
  /** Offers what's typed as a new option when nothing matches it exactly. */
  creatable?: boolean;
  hideClearAllButton?: boolean;
  "data-testid"?: string;
};

/**
 * A field that picks several options as pills, searching as you type, built as gravity's people picker is:
 * Backspace in the empty field removes the last pill, and the options already picked are not offered again.
 */
export const MultiSelect = ({
  value,
  defaultOptions = [],
  options,
  placeholder,
  label,
  loadingIndicator,
  emptyIndicator,
  onChange,
  maxSelected = Number.MAX_SAFE_INTEGER,
  onMaxSelected,
  hidePlaceholderWhenSelected = false,
  disabled = false,
  creatable = false,
  hideClearAllButton = false,
  "data-testid": dataTestId,
}: MultiSelectProps) => {
  const [selected, setSelected] = React.useState<Array<Option>>(value ?? []);
  const [previousValue, setPreviousValue] = React.useState(value);
  const [search, setSearch] = React.useState("");

  if (value !== previousValue) {
    setPreviousValue(value);

    if (value) {
      setSelected(value);
    }
  }

  const combobox = useCombobox({ onDropdownClose: () => combobox.resetSelectedOption() });

  const { dropdownOpened, selectFirstOption } = combobox;

  const typed = search.trim();
  const available = options ?? defaultOptions;

  const selectables = available.filter(
    (option) =>
      !selected.some((picked) => picked.value === option.value) &&
      matchesSearch(search, [option.label, option.value]),
  );

  const canCreate =
    creatable &&
    typed !== "" &&
    !available.some((option) => option.value === typed) &&
    !selected.some((picked) => picked.value === typed);

  const isLoading = Boolean(loadingIndicator);
  const isEmpty = selectables.length === 0 && !canCreate;
  const removable = selected.filter((option) => !option.fixed);

  const optionsKey = `${typed}\n${selectables.map((option) => option.value).join("\n")}`;

  // The first option is selected, so Enter takes it.
  React.useEffect(() => {
    if (dropdownOpened) {
      selectFirstOption();
    }
  }, [dropdownOpened, optionsKey, selectFirstOption]);

  const update = (next: Array<Option>) => {
    setSelected(next);
    onChange?.(next);
  };

  const pick = (optionValue: string) => {
    if (disabled) {
      return;
    }

    if (selected.length >= maxSelected) {
      onMaxSelected?.(selected.length);
      return;
    }

    const option =
      optionValue === CREATE_OPTION_VALUE
        ? { value: typed, label: typed }
        : available.find((candidate) => candidate.value === optionValue);

    if (option) {
      setSearch("");
      update([...selected, option]);
    }
  };

  const unpick = (optionValue: string) =>
    update(selected.filter((option) => option.value !== optionValue));

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const last = selected.at(-1);

    if (
      (event.key === "Backspace" || event.key === "Delete") &&
      search === "" &&
      last &&
      !last.fixed
    ) {
      event.preventDefault();
      unpick(last.value);
    }

    if (event.key === "Escape") {
      event.currentTarget.blur();
    }
  };

  return (
    <Combobox
      store={combobox}
      onOptionSubmit={pick}
      zIndex={FLOATING_Z_INDEX}
      position="bottom-start"
      width="target"
    >
      <Combobox.DropdownTarget>
        <PillsInput
          disabled={disabled}
          data-testid={dataTestId}
          onClick={() => {
            if (!disabled) {
              combobox.openDropdown();
            }
          }}
          rightSection={
            !hideClearAllButton && !disabled && removable.length > 0 ? (
              <CloseButton
                size="sm"
                aria-label="Clear all"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => update(selected.filter((option) => option.fixed))}
              />
            ) : null
          }
        >
          <Pill.Group>
            {selected.map((option) => (
              <Pill
                key={option.value}
                withRemoveButton={!option.fixed && !disabled}
                onRemove={() => unpick(option.value)}
                removeButtonProps={{ "aria-label": `Remove ${option.label}`, "aria-hidden": false }}
              >
                {option.label}
              </Pill>
            ))}

            <Combobox.EventsTarget>
              <PillsInput.Field
                value={search}
                disabled={disabled}
                placeholder={
                  hidePlaceholderWhenSelected && selected.length > 0 ? undefined : placeholder
                }
                aria-label={label ?? placeholder}
                className={classes.field}
                onChange={(event) => {
                  setSearch(event.currentTarget.value);
                  combobox.openDropdown();
                }}
                onFocus={() => {
                  if (!disabled) {
                    combobox.openDropdown();
                  }
                }}
                onBlur={() => combobox.closeDropdown()}
                onKeyDown={onKeyDown}
              />
            </Combobox.EventsTarget>
          </Pill.Group>
        </PillsInput>
      </Combobox.DropdownTarget>

      <Combobox.Dropdown
        className={classes.dropdown}
        hidden={!isLoading && isEmpty && !emptyIndicator}
      >
        <Combobox.Options className={classes.options}>
          {isLoading && loadingIndicator}

          {!isLoading && canCreate && (
            <SearchOption value={CREATE_OPTION_VALUE}>{`Create "${typed}"`}</SearchOption>
          )}

          {!isLoading &&
            selectables.map((option) => (
              <SearchOption key={option.value} value={option.value} disabled={option.disable}>
                {option.label}
              </SearchOption>
            ))}

          {!isLoading && isEmpty && emptyIndicator && <SearchEmpty>{emptyIndicator}</SearchEmpty>}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
};

const CREATE_OPTION_VALUE = "__create__";
