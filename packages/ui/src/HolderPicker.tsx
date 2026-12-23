import { accessInvite, accessInvitedEmail, addableHolders } from "@graffiti/shared/access.ts";
import type { AccessHolder } from "@graffiti/shared/access.ts";
import { Combobox, Group, Pill, PillsInput, Text, useCombobox } from "@mantine/core";
import { EnvelopeSimpleIcon, UserPlusIcon } from "@phosphor-icons/react";
import type { KeyboardEvent, ReactNode } from "react";
import { useState } from "react";

import { AccountAvatar } from "./AccountAvatar.tsx";
import { HolderMark } from "./HolderMark.tsx";
import { Mark } from "./Mark.tsx";
import { ResultRow } from "./ResultRow.tsx";
import { SearchHighlight } from "./SearchHighlight.tsx";

import classes from "./HolderPicker.module.css";

/**
 * A field that picks people and teams as chips with faces, searching as you type: the app
 * passes who it finds for what's typed (`candidates`, updated from `onSearch`), each listed as a
 * `ResultRow` with the typed words marked. With `invites`, a full email that matches no one is
 * the last option, keyed `invite:<email>` (`accessInvitedEmail` says who). Backspace in the empty
 * field removes the last chip. It holds only what's typed: the app keeps who's picked.
 *
 * `ManageAccess`'s add field and `@graffiti/ui/people`'s `PeoplePicker` are built on it.
 */
export function HolderPicker({
  value,
  onChange,
  candidates,
  onSearch,
  taken = [],
  invites = false,
  placeholder,
  disabled = false,
}: {
  value: ReadonlyArray<AccessHolder>;
  onChange: (holders: ReadonlyArray<AccessHolder>) => void;
  /** Who's found for what's typed. Key people `person:<email>` so an invite isn't offered for them. */
  candidates: ReadonlyArray<AccessHolder>;
  onSearch?: ((query: string) => void) | undefined;
  /** Who's listed already, so the field doesn't offer them again. */
  taken?: ReadonlyArray<{ key: string }> | undefined;
  /** Offers a full email that matches no one as the last option. */
  invites?: boolean | undefined;
  /** Shown while nothing is picked, and the field's label for screen readers. */
  placeholder: string;
  disabled?: boolean | undefined;
}) {
  const [search, setSearch] = useState("");
  const combobox = useCombobox({ onDropdownClose: () => combobox.resetSelectedOption() });
  const unavailable = [...taken, ...value];
  const found = addableHolders(candidates, unavailable);
  const invite = invites ? accessInvite(search, [...candidates, ...unavailable]) : null;
  const options = invite
    ? [...found, { ...invite, mark: <AccountAvatar name={invite.name} size={32} /> }]
    : found;
  const typed = search.trim() !== "";

  const type = (query: string) => {
    setSearch(query);
    onSearch?.(query);
    combobox.openDropdown();
    combobox.updateSelectedOptionIndex();
  };
  const pick = (key: string) => {
    const holder = options.find((each) => each.key === key);
    if (holder) {
      onChange([...value, holder]);
      type("");
    }
  };
  const unpick = (key: string) => onChange(value.filter((each) => each.key !== key));
  const backspace = (event: KeyboardEvent<HTMLInputElement>) => {
    const last = value.at(-1);
    if (event.key === "Backspace" && search === "" && last) {
      event.preventDefault();
      unpick(last.key);
    }
  };

  let message: ReactNode = null;
  if (typed && invites && !invite) {
    message = (
      <Group gap={10} wrap="nowrap" className={classes.hint}>
        <Mark color="gray" icon={EnvelopeSimpleIcon} size="sm" />
        <Text size="xs" c="dimmed">
          Type a full email address to invite someone new
        </Text>
      </Group>
    );
  } else if (typed && options.length === 0) {
    message = <Combobox.Empty>No one found</Combobox.Empty>;
  }

  return (
    <Combobox store={combobox} onOptionSubmit={pick}>
      <Combobox.DropdownTarget>
        <PillsInput
          leftSection={<UserPlusIcon size={16} />}
          disabled={disabled}
          onClick={() => combobox.openDropdown()}
        >
          <Pill.Group>
            {value.map((holder) => (
              <Pill
                key={holder.key}
                withRemoveButton
                onRemove={() => unpick(holder.key)}
                removeButtonProps={{ "aria-label": `Remove ${holder.name}` }}
              >
                <span className={classes.chip}>
                  <span className={classes.chipMark}>
                    <HolderMark holder={holder} />
                  </span>
                  {holder.name}
                </span>
              </Pill>
            ))}
            <Combobox.EventsTarget>
              <PillsInput.Field
                value={search}
                placeholder={value.length === 0 ? placeholder : undefined}
                aria-label={placeholder}
                onChange={(event) => type(event.currentTarget.value)}
                onFocus={() => combobox.openDropdown()}
                onBlur={() => combobox.closeDropdown()}
                onKeyDown={backspace}
              />
            </Combobox.EventsTarget>
          </Pill.Group>
        </PillsInput>
      </Combobox.DropdownTarget>
      <Combobox.Dropdown hidden={options.length === 0 && message === null}>
        <SearchHighlight query={search}>
          <Combobox.Options>
            {options.map((holder) => (
              <Combobox.Option key={holder.key} value={holder.key}>
                <ResultRow
                  icon={<HolderMark holder={holder} />}
                  title={accessInvitedEmail(holder) ? `Invite ${holder.name}` : holder.name}
                  subtitle={
                    accessInvitedEmail(holder) ? "They get access when they sign in" : holder.line
                  }
                />
              </Combobox.Option>
            ))}
            {message}
          </Combobox.Options>
        </SearchHighlight>
      </Combobox.Dropdown>
    </Combobox>
  );
}
