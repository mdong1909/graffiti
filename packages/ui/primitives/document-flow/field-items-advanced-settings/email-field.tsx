import { validateFields as validateEmailFields } from '@graffiti/lib/advanced-fields-validation/validate-fields';
import { DEFAULT_EMAIL_OVERFLOW_MODE } from '@graffiti/lib/types/field-meta';
import type { TEmailFieldMeta as EmailFieldMeta } from '@graffiti/lib/types/field-meta';
import { Input } from '@graffiti/ui/primitives/input';
import { Label } from '@graffiti/ui/primitives/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';

type EmailFieldAdvancedSettingsProps = {
  fieldState: EmailFieldMeta;
  handleFieldChange: (key: keyof EmailFieldMeta, value: string | boolean) => void;
  handleErrors: (errors: Array<string>) => void;
};

export const EmailFieldAdvancedSettings = ({
  fieldState,
  handleFieldChange,
  handleErrors,
}: EmailFieldAdvancedSettingsProps) => {
  const handleInput = (field: keyof EmailFieldMeta, value: string | boolean) => {
    const fontSize = field === 'fontSize' ? Number(value) : Number(fieldState.fontSize ?? 14);

    const errors = validateEmailFields({
      fontSize,
      overflow: fieldState.overflow ?? DEFAULT_EMAIL_OVERFLOW_MODE,
      type: 'email',
    });

    handleErrors(errors);
    handleFieldChange(field, value);
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Label>Font Size</Label>
        <Input
          id="fontSize"
          type="number"
          className="mt-2 bg-background"
          placeholder="Field font size"
          value={fieldState.fontSize}
          onChange={(e) => handleInput('fontSize', e.target.value)}
          min={8}
          max={96}
        />
      </div>

      <div>
        <Label>Text Align</Label>

        <Select value={fieldState.textAlign} onValueChange={(value) => handleInput('textAlign', value)}>
          <SelectTrigger className="mt-2 bg-background">
            <SelectValue placeholder="Select text align" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="left">Left</SelectItem>
            <SelectItem value="center">Center</SelectItem>
            <SelectItem value="right">Right</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};
