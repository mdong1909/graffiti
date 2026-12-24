import { Checkbox, TextInput } from "@mantine/core";
import { Controller } from "react-hook-form";
import type { Control } from "react-hook-form";

// Can't seem to get the non-any type to work with correct types.
// Eg Control<{ fontSize?: number } doesn't seem to work when there are required items.
// oxlint-disable-next-line typescript/no-explicit-any -- See above
type FormControlType = Control<any>;

export const EditorGenericFontSizeField = ({
  formControl,
  className,
}: {
  formControl: FormControlType;
  className?: string;
}) => {
  return (
    <Controller
      control={formControl}
      name="fontSize"
      render={({ field, fieldState }) => (
        <TextInput
          label="Font Size"
          error={fieldState.error?.message}
          className={className}
          data-testid="field-form-fontSize"
          type="number"
          min={8}
          max={96}
          placeholder="Field font size"
          {...field}
          onChange={(e) => {
            field.onChange(Number(e.target.value));
          }}
        />
      )}
    />
  );
};

export const EditorGenericRequiredField = ({
  formControl,
  className,
}: {
  formControl: FormControlType;
  className?: string;
}) => {
  return (
    <Controller
      control={formControl}
      name="required"
      render={({ field, fieldState }) => (
        <Checkbox
          className={className}
          data-testid="field-form-required"
          id="field-required"
          label="Required Field"
          error={fieldState.error?.message}
          checked={field.value === true}
          onChange={(event) => field.onChange(event.currentTarget.checked)}
        />
      )}
    />
  );
};

/**
 * Toggle to hide the text next to each option of a checkbox field.
 */
export const EditorGenericHideLabelField = ({
  formControl,
  className,
}: {
  formControl: FormControlType;
  className?: string;
}) => {
  return (
    <Controller
      control={formControl}
      name="hideLabel"
      render={({ field, fieldState }) => (
        <Checkbox
          className={className}
          data-testid="field-form-hideLabel"
          id="field-hide-label"
          label="Hide Option Labels"
          error={fieldState.error?.message}
          checked={field.value === true}
          onChange={(event) => field.onChange(event.currentTarget.checked)}
        />
      )}
    />
  );
};
