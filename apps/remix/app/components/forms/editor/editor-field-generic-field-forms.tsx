import {
  FIELD_MAX_LETTER_SPACING,
  FIELD_MAX_LINE_HEIGHT,
  FIELD_MIN_LETTER_SPACING,
  FIELD_MIN_LINE_HEIGHT,
} from '@documenso/lib/types/field-meta';
import { cn } from '@documenso/ui/lib/utils';
import { Checkbox } from '@documenso/ui/primitives/checkbox';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@documenso/ui/primitives/form/form';
import { Input } from '@documenso/ui/primitives/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@documenso/ui/primitives/select';
import { useEffect } from 'react';
import { useFormContext } from 'react-hook-form';
import type { Control } from 'react-hook-form';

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
    <FormField
      control={formControl}
      name="fontSize"
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>Font Size</FormLabel>
          <FormControl>
            <Input
              data-testid="field-form-fontSize"
              type="number"
              min={8}
              max={96}
              className="bg-background"
              placeholder="Field font size"
              {...field}
              onChange={(e) => {
                field.onChange(Number(e.target.value));
              }}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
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
    <FormField
      control={formControl}
      name="textAlign"
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>Text Align</FormLabel>
          <FormControl>
            <Select {...field} onValueChange={field.onChange}>
              <SelectTrigger data-testid="field-form-textAlign">
                <SelectValue placeholder="Select text align" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="left">Left</SelectItem>
                <SelectItem value="center">Center</SelectItem>
                <SelectItem value="right">Right</SelectItem>
              </SelectContent>
            </Select>
          </FormControl>
          <FormMessage />
        </FormItem>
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
    <FormField
      control={formControl}
      name="verticalAlign"
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>Vertical Align</FormLabel>
          <FormControl>
            <Select {...field} onValueChange={field.onChange}>
              <SelectTrigger data-testid="field-form-verticalAlign">
                <SelectValue placeholder="Select vertical align" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="top">Top</SelectItem>
                <SelectItem value="middle">Middle</SelectItem>
                <SelectItem value="bottom">Bottom</SelectItem>
              </SelectContent>
            </Select>
          </FormControl>
          <FormMessage />
        </FormItem>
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
    <FormField
      control={formControl}
      name="lineHeight"
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>Line Height</FormLabel>
          <FormControl>
            <Input
              data-testid="field-form-lineHeight"
              type="number"
              min={FIELD_MIN_LINE_HEIGHT}
              max={FIELD_MAX_LINE_HEIGHT}
              className="bg-background"
              placeholder="Line height"
              {...field}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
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
    <FormField
      control={formControl}
      name="letterSpacing"
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>Letter Spacing</FormLabel>
          <FormControl>
            <Input
              data-testid="field-form-letterSpacing"
              type="number"
              min={FIELD_MIN_LETTER_SPACING}
              max={FIELD_MAX_LETTER_SPACING}
              className="bg-background"
              placeholder="Letter spacing"
              {...field}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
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
  const { watch, setValue } = useFormContext();

  const readOnly: unknown = watch('readOnly');

  useEffect(() => {
    if (readOnly) {
      setValue('required', false);
    }
  }, [readOnly]);

  return (
    <FormField
      control={formControl}
      name="required"
      render={({ field }) => (
        <FormItem className={cn('flex items-center space-x-2', className)}>
          <FormControl>
            <div className="flex items-center">
              <Checkbox
                data-testid="field-form-required"
                id="field-required"
                checked={field.value === true}
                onCheckedChange={field.onChange}
              />

              <label className="ml-2 text-muted-foreground text-sm" htmlFor="field-required">
                Required Field
              </label>
            </div>
          </FormControl>
          <FormMessage />
        </FormItem>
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
  const { watch, setValue } = useFormContext();

  const required: unknown = watch('required');

  useEffect(() => {
    if (required) {
      setValue('readOnly', false);
    }
  }, [required]);

  return (
    <FormField
      control={formControl}
      name="readOnly"
      render={({ field }) => (
        <FormItem className={cn('flex items-center space-x-2', className)}>
          <FormControl>
            <div className="flex items-center">
              <Checkbox
                data-testid="field-form-readOnly"
                id="field-read-only"
                checked={field.value === true}
                onCheckedChange={field.onChange}
              />

              <label className="ml-2 text-muted-foreground text-sm" htmlFor="field-read-only">
                Read Only
              </label>
            </div>
          </FormControl>
          <FormMessage />
        </FormItem>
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
    <FormField
      control={formControl}
      name="hideLabel"
      render={({ field }) => (
        <FormItem className={cn('flex items-center space-x-2', className)}>
          <FormControl>
            <div className="flex items-center">
              <Checkbox
                data-testid="field-form-hideLabel"
                id="field-hide-label"
                checked={field.value === true}
                onCheckedChange={field.onChange}
              />

              <label className="ml-2 text-muted-foreground text-sm" htmlFor="field-hide-label">
                Hide Option Labels
              </label>
            </div>
          </FormControl>
          <FormMessage />
        </FormItem>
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
    <FormField
      control={formControl}
      name="label"
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>Label</FormLabel>
          <FormControl>
            <Input data-testid="field-form-label" placeholder="Field label" {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
