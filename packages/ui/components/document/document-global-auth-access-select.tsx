import { DOCUMENT_AUTH_TYPES } from '@documenso/lib/constants/document-auth';
import { DocumentAccessAuth } from '@documenso/lib/types/document-auth';
import { MultiSelect } from '@documenso/ui/primitives/multiselect';
import type { Option } from '@documenso/ui/primitives/multiselect';
import { Tooltip, TooltipContent, TooltipTrigger } from '@documenso/ui/primitives/tooltip';
import { InfoIcon } from 'lucide-react';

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
      value: '-1',
      label: 'No restrictions',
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
  const selectedOptions = value?.flatMap((val) => authOptions.find((option) => option.value === val) ?? []) ?? [];

  // Convert default value to Option array
  const defaultOptions = defaultValue?.flatMap((val) => authOptions.find((option) => option.value === val) ?? []) ?? [];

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
      placeholder={placeholder || 'Select access methods'}
      className="bg-background text-muted-foreground"
      hideClearAllButton={false}
      data-testid="documentAccessSelectValue"
    />
  );
};

DocumentGlobalAuthAccessSelect.displayName = 'DocumentGlobalAuthAccessSelect';

export const DocumentGlobalAuthAccessTooltip = () => (
  <Tooltip>
    <TooltipTrigger>
      <InfoIcon className="mx-2 h-4 w-4" />
    </TooltipTrigger>

    <TooltipContent className="max-w-md space-y-2 p-4 text-foreground">
      <h2>
        <strong>Document access</strong>
      </h2>

      <p>The authentication methods required for recipients to view the document.</p>

      <p className="mt-2">Multiple access methods can be selected.</p>

      <ul className="ml-3.5 list-outside list-disc space-y-0.5 py-2">
        <li>
          <strong>Require account</strong> - The recipient must be signed in to view the document
        </li>
        <li>
          <strong>No restrictions</strong> - The document can be accessed directly by the URL sent to the recipient
        </li>
      </ul>
    </TooltipContent>
  </Tooltip>
);
