import { DOCUMENT_AUTH_TYPES } from "@graffiti/shared/constants/document-auth.ts";
import { RecipientActionAuth } from "@graffiti/shared/types/document-auth.ts";
import { MultiSelect } from "@graffiti/ui/primitives/multiselect";
import type { Option } from "@graffiti/ui/primitives/multiselect";
import { Tooltip, TooltipContent, TooltipTrigger } from "@graffiti/ui/primitives/tooltip";
import { InfoIcon } from "@phosphor-icons/react";

import classes from "./recipient-action-auth-select.module.css";

export interface RecipientActionAuthSelectProps {
  value?: Array<string>;
  defaultValue?: Array<string>;
  onValueChange?: (value: Array<string>) => void;
  disabled?: boolean;
  placeholder?: string;
}

export const RecipientActionAuthSelect = ({
  value,
  defaultValue,
  onValueChange,
  disabled,
  placeholder,
}: RecipientActionAuthSelectProps) => {
  // Convert auth types to MultiSelect options
  const authOptions: Array<Option> = [
    {
      value: "-1",
      label: "Inherit authentication method",
    },
    ...Object.values(RecipientActionAuth)
      .filter((auth) => auth !== RecipientActionAuth.ACCOUNT)
      .map((authType) => ({
        value: authType,
        label: DOCUMENT_AUTH_TYPES[authType].value,
      })),
  ];

  // Convert string array to Option array for MultiSelect
  const selectedOptions =
    value?.flatMap((val) => authOptions.find((option) => option.value === val) ?? []) ?? [];

  // Convert default value to Option array
  const defaultOptions =
    defaultValue?.flatMap((val) => authOptions.find((option) => option.value === val) ?? []) ?? [];

  const handleChange = (options: Array<Option>) => {
    const values = options.map((option) => option.value);
    onValueChange?.(values);
  };

  return (
    <div className={classes.root}>
      <MultiSelect
        value={selectedOptions}
        defaultOptions={defaultOptions}
        options={authOptions}
        onChange={handleChange}
        disabled={disabled}
        placeholder={placeholder || "Select authentication methods"}
        maxSelected={4} // Allow selecting up to 4 auth methods
        hideClearAllButton={false}
      />

      <Tooltip>
        <TooltipTrigger
          className={classes.trigger}
          data-has-value={selectedOptions.length > 0 || undefined}
        >
          <InfoIcon size={16} />
        </TooltipTrigger>

        <TooltipContent className={classes.tooltip}>
          <h2>
            <strong>Recipient action authentication</strong>
          </h2>

          <p>The authentication methods required for recipients to sign fields</p>

          <p className={classes.note}>
            These will override any global settings. Multiple methods can be selected.
          </p>

          <ul className={classes.list}>
            <li>
              <strong>Inherit authentication method</strong> - Use the global action signing
              authentication method configured in the "General Settings" step
            </li>
            <li>
              <strong>Require passkey</strong> - The recipient must have an account and passkey
              configured via their settings
            </li>
            <li>
              <strong>Require 2FA</strong> - The recipient must have an account and 2FA enabled via
              their settings
            </li>
            <li>
              <strong>None</strong> - No authentication required
            </li>
          </ul>
        </TooltipContent>
      </Tooltip>
    </div>
  );
};
