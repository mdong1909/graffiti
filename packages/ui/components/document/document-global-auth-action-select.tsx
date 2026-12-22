import { DOCUMENT_AUTH_TYPES } from "@graffiti/shared/constants/document-auth.ts";
import { DocumentActionAuth, DocumentAuth } from "@graffiti/shared/types/document-auth.ts";
import { MultiSelect } from "@graffiti/ui/primitives/multiselect";
import type { Option } from "@graffiti/ui/primitives/multiselect";
import { Tooltip, TooltipContent, TooltipTrigger } from "@graffiti/ui/primitives/tooltip";
import { InfoIcon } from "@phosphor-icons/react";

import tooltipClasses from "./settings-tooltip.module.css";

export interface DocumentGlobalAuthActionSelectProps {
  value?: Array<string>;
  defaultValue?: Array<string>;
  onValueChange?: (value: Array<string>) => void;
  disabled?: boolean;
  placeholder?: string;
}

export const DocumentGlobalAuthActionSelect = ({
  value,
  defaultValue,
  onValueChange,
  disabled,
  placeholder,
}: DocumentGlobalAuthActionSelectProps) => {
  // Convert auth types to MultiSelect options
  const authOptions: Array<Option> = [
    {
      value: "-1",
      label: "No restrictions",
    },
    ...Object.values(DocumentActionAuth)
      .filter((auth) => auth !== DocumentAuth.ACCOUNT)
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
    <MultiSelect
      value={selectedOptions}
      defaultOptions={defaultOptions}
      options={authOptions}
      onChange={handleChange}
      disabled={disabled}
      placeholder={placeholder || "Select authentication methods"}
      hideClearAllButton={false}
      data-testid="documentActionSelectValue"
    />
  );
};

DocumentGlobalAuthActionSelect.displayName = "DocumentGlobalAuthActionSelect";

export const DocumentGlobalAuthActionTooltip = () => (
  <Tooltip>
    <TooltipTrigger>
      <InfoIcon size={16} className={tooltipClasses.infoIcon} />
    </TooltipTrigger>

    <TooltipContent className={tooltipClasses.tooltip}>
      <h2>Global recipient action authentication</h2>

      <p>The authentication methods required for recipients to sign the signature field.</p>

      <p>
        These can be overriden by setting the authentication requirements directly on each recipient
        in the next step. Multiple methods can be selected.
      </p>

      <ul className={tooltipClasses.list}>
        <li>
          <strong>Require passkey</strong> - The recipient must have an account and passkey
          configured via their settings
        </li>
        <li>
          <strong>Require 2FA</strong> - The recipient must have an account and 2FA enabled via
          their settings
        </li>

        <li>
          <strong>Require password</strong> - The recipient must have an account and password
          configured via their settings, the password will be verified during signing
        </li>

        <li>
          <strong>No restrictions</strong> - No authentication required
        </li>
      </ul>
    </TooltipContent>
  </Tooltip>
);
