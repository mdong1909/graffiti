import { DEFAULT_FIELD_FONT_SIZE, ZRadioFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import type { TRadioFieldMeta as RadioFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { Checkbox } from "@graffiti/ui/primitives/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { Group } from "@mantine/core";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import { zodFormResolver } from "~/utils/zod-form-resolver";

import {
  EditorGenericFontSizeField,
  EditorGenericHideLabelField,
  EditorGenericReadOnlyField,
  EditorGenericRequiredField,
} from "./editor-field-generic-field-forms";
import {
  EditorFormRemoveValueButton,
  EditorFormValueList,
  EditorFormValuesSection,
} from "./editor-form-parts";

import classes from "./editor-form.module.css";

const ZRadioFieldFormSchema = ZRadioFieldMeta.pick({
  label: true,
  hideLabel: true,
  direction: true,
  values: true,
  required: true,
  readOnly: true,
  fontSize: true,
}).refine(
  (data) => {
    // There cannot be more than one checked option
    if (data.values) {
      const checkedValues = data.values.filter((option) => option.checked);
      return checkedValues.length <= 1;
    }
    return true;
  },
  {
    message: "There cannot be more than one checked option",
    path: ["values"],
  },
);

type TRadioFieldFormSchema = z.infer<typeof ZRadioFieldFormSchema>;

export type EditorFieldRadioFormProps = {
  value: RadioFieldMeta | undefined;
  onValueChange: (value: RadioFieldMeta) => void;
};

export const EditorFieldRadioForm = ({
  value = {
    type: "radio",
    direction: "vertical",
  },
  onValueChange,
}: EditorFieldRadioFormProps) => {
  const form = useForm<TRadioFieldFormSchema>({
    resolver: zodFormResolver<TRadioFieldFormSchema>(ZRadioFieldFormSchema),
    mode: "onChange",
    defaultValues: {
      label: value.label || "",
      hideLabel: value.hideLabel ?? false,
      values: value.values || [{ id: 1, checked: false, value: "Default value" }],
      required: value.required || false,
      readOnly: value.readOnly || false,
      direction: value.direction || "vertical",
      fontSize: value.fontSize || DEFAULT_FIELD_FONT_SIZE,
    },
  });

  const formValues = useWatch({
    control: form.control,
  });

  const addValue = () => {
    const currentValues = form.getValues("values") || [];
    const newId =
      currentValues.length > 0 ? Math.max(...currentValues.map((val) => val.id)) + 1 : 1;

    const newValues = [...currentValues, { id: newId, checked: false, value: "" }];
    form.setValue("values", newValues);
  };

  const removeValue = (index: number) => {
    const currentValues = form.getValues("values") || [];

    if (currentValues.length === 1) {
      return;
    }

    const newValues = [...currentValues];
    newValues.splice(index, 1);

    form.setValue("values", newValues);
  };

  useEffect(() => {
    const validatedFormValues = ZRadioFieldFormSchema.safeParse(formValues);

    if (validatedFormValues.success) {
      onValueChange({
        type: "radio",
        ...validatedFormValues.data,
      });
    }
  }, [formValues]);

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset className={classes.fieldset}>
          <EditorGenericFontSizeField formControl={form.control} />

          <FormField
            control={form.control}
            name="direction"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Direction</FormLabel>
                <FormControl>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger data-testid="field-form-direction">
                      <SelectValue placeholder="Select direction" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="vertical">Vertical</SelectItem>
                      <SelectItem value="horizontal">Horizontal</SelectItem>
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <EditorGenericRequiredField formControl={form.control} />

          <EditorGenericReadOnlyField formControl={form.control} />

          <EditorGenericHideLabelField formControl={form.control} />

          <EditorFormValuesSection title="Radio values" onAdd={addValue}>
            <EditorFormValueList>
              {(formValues.values || []).map((value, index) => (
                <Group component="li" key={`radio-value-${index}`} gap={8} wrap="nowrap">
                  <FormField
                    control={form.control}
                    name={`values.${index}.checked`}
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Checkbox
                            data-testid={`field-form-values-${index}-checked`}
                            checked={field.value}
                            onCheckedChange={(value) => {
                              // Uncheck all other values.
                              const currentValues = form.getValues("values") || [];

                              if (value) {
                                const newValues = currentValues.map((val) => ({
                                  ...val,
                                  checked: false,
                                }));

                                form.setValue("values", newValues);
                              }

                              field.onChange(value);
                            }}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name={`values.${index}.value`}
                    render={({ field }) => (
                      <FormItem className={classes.grow}>
                        <FormControl>
                          <Input data-testid={`field-form-values-${index}-value`} {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <EditorFormRemoveValueButton index={index} onClick={() => removeValue(index)} />
                </Group>
              ))}
            </EditorFormValueList>
          </EditorFormValuesSection>
        </fieldset>
      </form>
    </Form>
  );
};
