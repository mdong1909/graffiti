import type { Phone } from "@graffiti/shared/phone.ts";
import {
  getPhoneCountry,
  getPhoneError,
  parsePhone,
  PHONE_COUNTRIES,
} from "@graffiti/shared/phone.ts";
import { Autocomplete, Group, Select, Text } from "@mantine/core";

import classes from "./PhoneInput.module.css";

type KnownPhone = {
  name: string;
  /** With its country code, "+65 0000 0001". Each is listed once. */
  phone: string;
};

type PhoneInputProps = {
  name?: string;
  label: string;
  description?: string;
  /** Shown in place of the field's own check of the number's length. */
  error?: string;
  value: Phone;
  onChange: (value: Phone) => void;
  /** People to pick from instead of typing. */
  known?: ReadonlyArray<KnownPhone>;
};

/**
 * A phone number with its country code beside it. The number is spaced and its length checked for the
 * country, and pasting one with its own code (`+852 …`) switches to that country.
 */
export const PhoneInput = ({
  name,
  label,
  description,
  error = "",
  value,
  onChange,
  known = [],
}: PhoneInputProps) => {
  const countryPicker = (
    <Select
      aria-label={`${label} country code`}
      searchable
      allowDeselect={false}
      nothingFoundMessage="No country by that name"
      comboboxProps={{ width: 240, position: "bottom-start" }}
      data={PHONE_COUNTRIES.map((country) => ({
        value: country.id,
        label: `${country.id} +${country.code}`,
      }))}
      filter={({ options, search }) =>
        options.filter(
          (option) =>
            "value" in option &&
            `${getPhoneCountry(option.value).name} ${option.label}`
              .toLowerCase()
              .includes(search.trim().toLowerCase()),
        )
      }
      renderOption={({ option }) => (
        <Group justify="space-between" flex={1} wrap="nowrap">
          <Text size="sm">{getPhoneCountry(option.value).name}</Text>
          <Text size="sm" c="dimmed">
            +{getPhoneCountry(option.value).code}
          </Text>
        </Group>
      )}
      value={value.countryId}
      onChange={(countryId) => onChange(parsePhone(value.number, countryId ?? value.countryId))}
    />
  );

  return (
    <Autocomplete
      name={name}
      type="tel"
      label={label}
      description={description}
      error={error || getPhoneError(value)}
      // The box itself has the label, hint and error, so a screen reader ties them to the number.
      inputContainer={(input) => (
        <div className={classes.phone}>
          {countryPicker}
          <div>{input}</div>
        </div>
      )}
      data={known.map(({ phone }) => phone)}
      filter={({ options }) => options}
      renderOption={({ option }) => (
        <div>
          <Text size="sm">{known.find(({ phone }) => phone === option.value)?.name}</Text>
          <Text size="xs" c="dimmed">
            {option.value}
          </Text>
        </div>
      )}
      value={value.number}
      onChange={(text) => onChange(parsePhone(text, value.countryId))}
    />
  );
};
