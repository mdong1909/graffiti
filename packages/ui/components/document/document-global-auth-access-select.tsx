import { DOCUMENT_AUTH_TYPES } from "@graffiti/shared/constants/document-auth.ts";
import { DocumentAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import { MultiSelect } from "@graffiti/ui/primitives/multiselect";
import type { Option } from "@graffiti/ui/primitives/multiselect";
import { Tooltip, TooltipContent, TooltipTrigger } from "@graffiti/ui/primitives/tooltip";
import { InfoIcon } from "@phosphor-icons/react";

import tooltipClasses from "./settings-tooltip.module.css";

export interface DocumentGlobalAuthAccessSelectProps {
  value?: Array<string>;
  defaultValue?: Array<string>;
  onValueChange?: (value: Array<string>) => void;
  disabled?: boolean;
  placeholder?: string;
}

export const DocumentGlobalAuthAccessSelect = ({
  value,
  defaultValue,
  onValueChange,
  disabled,
  placeholder,
}: DocumentGlobalAuthAccessSelectProps) => {
  // Convert auth types to MultiSelect options
  const authOptions: Array<Option> = [
    {
      value: "-1",
      label: "No restrictions",
    },
    ...Object.values(DocumentAccessAuth)
      // External 2FA is set through the API. Keep it visible when it is already set, so a save does not drop it.
      .filter(
        (authType) =>
          authType !== DocumentAccessAuth.EXTERNAL_TWO_FACTOR_AUTH ||
          value?.includes(authType) ||
          defaultValue?.includes(authType),
      )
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
      placeholder={placeholder || "Select access methods"}
      hideClearAllButton={false}
      data-testid="documentAccessSelectValue"
    />
  );
};

DocumentGlobalAuthAccessSelect.displayName = "DocumentGlobalAuthAccessSelect";

export const DocumentGlobalAuthAccessTooltip = () => (
  <Tooltip>
    <TooltipTrigger>
      <InfoIcon size={16} className={tooltipClasses.infoIcon} />
    </TooltipTrigger>

    <TooltipContent className={tooltipClasses.tooltip}>
      <h2>
        <strong>Document access</strong>
      </h2>

      <p>The authentication methods required for recipients to view the document.</p>

      <p>Multiple access methods can be selected.</p>

      <ul className={tooltipClasses.list}>
        <li>
          <strong>Require account</strong> - The recipient must be signed in to view the document
        </li>
        <li>
          <strong>No restrictions</strong> - The document can be accessed directly by the URL sent
          to the recipient
        </li>
      </ul>
    </TooltipContent>
  </Tooltip>
);
