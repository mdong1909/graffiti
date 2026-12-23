import { matchesSearch } from "@graffiti/shared/utils/search-match.ts";
import { Combobox, Pill, PillsInput, useCombobox } from "@mantine/core";
import { useEffect, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

import classes from "./recipient-pills-input.module.css";

export type RecipientOption = {
  /** Their email address. */
  value: string;
  label: string;
};

type RecipientPillsInputProps = {
  value: Array<RecipientOption>;
  onChange: (options: Array<RecipientOption>) => void;
  options?: Array<RecipientOption>;
  /** The field's accessible name. */
  label: string;
  placeholder: string;
  /** Shown in place of the options while they load. */
  loadingIndicator?: ReactNode;
  /** Shown when nothing is left to pick. */
  emptyIndicator: ReactNode;
};

/**
 * Picks people as pills, searching as you type, and takes an address that isn't on the list. Mantine's `TagsInput`
 * would do but for one thing: its pills show the value, here an address, rather than the person's name.
 */
export const RecipientPillsInput = ({
  value,
  onChange,
  options = [],
  label,
  placeholder,
  loadingIndicator,
  emptyIndicator,
}: RecipientPillsInputProps) => {
  const [search, setSearch] = useState("");
  const combobox = useCombobox({ onDropdownClose: () => combobox.resetSelectedOption() });
  const { dropdownOpened, selectFirstOption } = combobox;

  const typed = search.trim();
  const isPicked = (email: string) => value.some((picked) => picked.value === email);

  const selectables = options.filter(
    (option) => !isPicked(option.value) && matchesSearch(search, [option.label, option.value]),
  );

  const canCreate =
    typed !== "" && !isPicked(typed) && !options.some((option) => option.value === typed);

  const isEmpty = selectables.length === 0 && !canCreate;
  const optionsKey = `${typed}\n${selectables.map((option) => option.value).join("\n")}`;

  // The first option is selected, so Enter takes it.
  useEffect(() => {
    if (dropdownOpened) {
      selectFirstOption();
    }
  }, [dropdownOpened, optionsKey, selectFirstOption]);

  const pick = (picked: string) => {
    const option =
      picked === CREATE_OPTION_VALUE
        ? { value: typed, label: typed }
        : options.find((candidate) => candidate.value === picked);

    if (option) {
      setSearch("");
      onChange([...value, option]);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && search === "" && value.length > 0) {
      event.preventDefault();
      onChange(value.slice(0, -1));
    }
  };

  return (
    <Combobox store={combobox} onOptionSubmit={pick} position="bottom-start" width="target">
      <Combobox.DropdownTarget>
        <PillsInput onClick={() => combobox.openDropdown()}>
          <Pill.Group>
            {value.map((option) => (
              <Pill
                key={option.value}
                withRemoveButton
                onRemove={() => onChange(value.filter((picked) => picked.value !== option.value))}
                removeButtonProps={{ "aria-label": `Remove ${option.label}`, "aria-hidden": false }}
              >
                {option.label}
              </Pill>
            ))}

            <Combobox.EventsTarget>
              <PillsInput.Field
                value={search}
                placeholder={value.length > 0 ? undefined : placeholder}
                aria-label={label}
                onChange={(event) => {
                  setSearch(event.currentTarget.value);
                  combobox.openDropdown();
                }}
                onFocus={() => combobox.openDropdown()}
                onBlur={() => combobox.closeDropdown()}
                onKeyDown={onKeyDown}
              />
            </Combobox.EventsTarget>
          </Pill.Group>
        </PillsInput>
      </Combobox.DropdownTarget>

      <Combobox.Dropdown>
        <Combobox.Options className={classes.options}>
          {loadingIndicator ?? (
            <>
              {canCreate && (
                <Combobox.Option value={CREATE_OPTION_VALUE}>{`Create "${typed}"`}</Combobox.Option>
              )}

              {selectables.map((option) => (
                <Combobox.Option key={option.value} value={option.value}>
                  {option.label}
                </Combobox.Option>
              ))}

              {isEmpty && <Combobox.Empty>{emptyIndicator}</Combobox.Empty>}
            </>
          )}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
};

const CREATE_OPTION_VALUE = "__create__";
