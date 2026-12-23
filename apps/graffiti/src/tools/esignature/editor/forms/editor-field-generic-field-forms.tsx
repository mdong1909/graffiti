import {
  FIELD_MAX_LETTER_SPACING,
  FIELD_MAX_LINE_HEIGHT,
  FIELD_MIN_LETTER_SPACING,
  FIELD_MIN_LINE_HEIGHT,
} from "@graffiti/shared/types/field-meta.ts";
import { Checkbox, TextInput, Select } from "@mantine/core";
import { useEffect } from "react";
import { useFormContext, useWatch, Controller } from "react-hook-form";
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

export const EditorGenericTextAlignField = ({
  formControl,
  className,
}: {
  formControl: FormControlType;
  className?: string;
}) => {
  return (
    <Controller
      control={formControl}
      name="textAlign"
      render={({ field, fieldState }) => (
        <Select
          label="Text Align"
          error={fieldState.error?.message}
          allowDeselect={false}
          data={[
            { value: "left", label: "Left" },
            { value: "center", label: "Center" },
            { value: "right", label: "Right" },
          ]}
          {...field}
          onChange={field.onChange}
          className={className}
          data-testid="field-form-textAlign"
          placeholder="Select text align"
        />
      )}
    />
  );
};

export const EditorGenericVerticalAlignField = ({
  formControl,
  className,
}: {
  formControl: FormControlType;
  className?: string;
}) => {
  return (
    <Controller
      control={formControl}
      name="verticalAlign"
      render={({ field, fieldState }) => (
        <Select
          label="Vertical Align"
          error={fieldState.error?.message}
          allowDeselect={false}
          data={[
            { value: "top", label: "Top" },
            { value: "middle", label: "Middle" },
            { value: "bottom", label: "Bottom" },
          ]}
          {...field}
          onChange={field.onChange}
          className={className}
          data-testid="field-form-verticalAlign"
          placeholder="Select vertical align"
        />
      )}
    />
  );
};

export const EditorGenericLineHeightField = ({
  formControl,
  className,
}: {
  formControl: FormControlType;
  className?: string;
}) => {
  return (
    <Controller
      control={formControl}
      name="lineHeight"
      render={({ field, fieldState }) => (
        <TextInput
          label="Line Height"
          error={fieldState.error?.message}
          className={className}
          data-testid="field-form-lineHeight"
          type="number"
          min={FIELD_MIN_LINE_HEIGHT}
          max={FIELD_MAX_LINE_HEIGHT}
          placeholder="Line height"
          {...field}
        />
      )}
    />
  );
};

export const EditorGenericLetterSpacingField = ({
  formControl,
  className,
}: {
  formControl: FormControlType;
  className?: string;
}) => {
  return (
    <Controller
      control={formControl}
      name="letterSpacing"
      render={({ field, fieldState }) => (
        <TextInput
          label="Letter Spacing"
          error={fieldState.error?.message}
          className={className}
          data-testid="field-form-letterSpacing"
          type="number"
          min={FIELD_MIN_LETTER_SPACING}
          max={FIELD_MAX_LETTER_SPACING}
          placeholder="Letter spacing"
          {...field}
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
  const { control, setValue } = useFormContext();

  const readOnly: unknown = useWatch({
    control,
    name: "readOnly",
  });

  useEffect(() => {
    if (readOnly) {
      setValue("required", false);
    }
  }, [readOnly, setValue]);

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

export const EditorGenericReadOnlyField = ({
  formControl,
  className,
}: {
  formControl: FormControlType;
  className?: string;
}) => {
  const { control, setValue } = useFormContext();

  const required: unknown = useWatch({
    control,
    name: "required",
  });

  useEffect(() => {
    if (required) {
      setValue("readOnly", false);
    }
  }, [required, setValue]);

  return (
    <Controller
      control={formControl}
      name="readOnly"
      render={({ field, fieldState }) => (
        <Checkbox
          className={className}
          data-testid="field-form-readOnly"
          id="field-read-only"
          label="Read Only"
          error={fieldState.error?.message}
          checked={field.value === true}
          onChange={(event) => field.onChange(event.currentTarget.checked)}
        />
      )}
    />
  );
};

/**
 * Toggle to hide the text next to each option of a checkbox or radio field.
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

export const EditorGenericLabelField = ({
  formControl,
  className,
}: {
  formControl: FormControlType;
  className?: string;
}) => {
  return (
    <Controller
      control={formControl}
      name="label"
      render={({ field, fieldState }) => (
        <TextInput
          label="Label"
          error={fieldState.error?.message}
          className={className}
          data-testid="field-form-label"
          placeholder="Field label"
          {...field}
        />
      )}
    />
  );
};
