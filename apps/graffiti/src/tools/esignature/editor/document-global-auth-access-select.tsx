import { DOCUMENT_AUTH_TYPES } from "@graffiti/shared/constants/document-auth.ts";
import { DocumentAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import { HelpTip } from "@graffiti/ui/HelpTip";
import { MultiSelect } from "@mantine/core";
import { InfoIcon } from "@phosphor-icons/react";

import tooltipClasses from "~/client/settings/settings-tooltip.module.css";

export type DocumentGlobalAuthAccessSelectProps = {
  value?: Array<string>;
  onValueChange?: (value: Array<string>) => void;
  disabled?: boolean;
  placeholder?: string;
};

export const DocumentGlobalAuthAccessSelect = ({
  value,
  onValueChange,
  disabled,
  placeholder,
}: DocumentGlobalAuthAccessSelectProps) => {
  const authOptions = [
    {
      value: "-1",
      label: "No restrictions",
    },
    ...Object.values(DocumentAccessAuth).map((authType) => ({
      value: authType,
      label: DOCUMENT_AUTH_TYPES[authType].value,
    })),
  ];

  return (
    <MultiSelect
      value={value ?? []}
      data={authOptions}
      onChange={onValueChange}
      disabled={disabled}
      placeholder={value?.length ? undefined : placeholder || "Select access methods"}
      aria-label={placeholder || "Select access methods"}
      searchable
      clearable
      hidePickedOptions
      data-testid="documentAccessSelectValue"
    />
  );
};

export const DocumentGlobalAuthAccessTooltip = () => (
  <HelpTip label="About document access" icon={InfoIcon} size={16}>
    <div className={tooltipClasses.tooltip}>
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
    </div>
  </HelpTip>
);
