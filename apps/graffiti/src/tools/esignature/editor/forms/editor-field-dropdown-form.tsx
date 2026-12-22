import { DEFAULT_FIELD_FONT_SIZE } from "@graffiti/shared/types/field-meta.ts";
import type { TDropdownFieldMeta as DropdownFieldMeta } from "@graffiti/shared/types/field-meta.ts";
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
import { zodResolver } from "@hookform/resolvers/zod";
import { Box, Group } from "@mantine/core";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import {
  EditorGenericFontSizeField,
  EditorGenericReadOnlyField,
  EditorGenericRequiredField,
} from "./editor-field-generic-field-forms";
import {
  EditorFormRemoveValueButton,
  EditorFormValueList,
  EditorFormValuesSection,
} from "./editor-form-parts";

import classes from "./editor-form.module.css";

const ZDropdownFieldFormSchema = z.object({
  defaultValue: z.string().optional(),
  values: z
    .object({
      value: z.string().min(1, {
        message: "Option value cannot be empty",
      }),
    })
    .array()
    .min(1, {
      message: "Dropdown must have at least one option",
    })
    .superRefine((values, ctx) => {
      const seen = new Map<string, Array<number>>(); // value → indices

      values.forEach((item, index) => {
        const key = item.value;
        const indexes = seen.get(key) ?? [];
        seen.set(key, indexes);
        indexes.push(index);
      });

      for (const [key, indices] of seen) {
        if (indices.length > 1 && key.trim() !== "") {
          for (const i of indices) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Duplicate values are not allowed",
              path: [i, "value"],
            });
          }
        }
      }
    }),
  required: z.boolean().optional(),
  readOnly: z.boolean().optional(),
  fontSize: z.number().optional(),
});

type TDropdownFieldFormSchema = z.infer<typeof ZDropdownFieldFormSchema>;

type EditorFieldDropdownFormProps = {
  value: DropdownFieldMeta | undefined;
  onValueChange: (value: DropdownFieldMeta) => void;
};

export const EditorFieldDropdownForm = ({
  value = {
    type: "dropdown",
  },
  onValueChange,
}: EditorFieldDropdownFormProps) => {
  const form = useForm<TDropdownFieldFormSchema>({
    resolver: zodResolver(ZDropdownFieldFormSchema),
    mode: "onChange",
    defaultValues: {
      defaultValue: value.defaultValue,
      values: value.values || [{ value: "Option 1" }],
      required: value.required || false,
      readOnly: value.readOnly || false,
      fontSize: value.fontSize || DEFAULT_FIELD_FONT_SIZE,
    },
  });

  const formValues = useWatch({
    control: form.control,
  });

  const addValue = () => {
    const currentValues = form.getValues("values") || [];

    let newValue = "New option";

    // Iterate to create a unique value
    for (let i = 0; i < currentValues.length; i++) {
      newValue = `New option ${i + 1}`;
      if (currentValues.some((item) => item.value === `New option ${i + 1}`)) {
        newValue = `New option ${i + 1}`;
      } else {
        break;
      }
    }

    const newValues = [...currentValues, { value: newValue }];

    form.setValue("values", newValues);
  };

  const removeValue = (index: number) => {
    const currentValues = form.getValues("values") || [];

    if (currentValues.length === 1) {
      return;
    }

    const newValues = [...currentValues];
    const removedValue = currentValues[index].value;
    newValues.splice(index, 1);

    form.setValue("values", newValues);

    if (form.getValues("defaultValue") === removedValue) {
      form.setValue("defaultValue", undefined);
    }
  };

  useEffect(() => {
    const validatedFormValues = ZDropdownFieldFormSchema.safeParse(formValues);

    if (validatedFormValues.success) {
      onValueChange({
        type: "dropdown",
        ...validatedFormValues.data,
      });
    }
  }, [formValues]);

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset className={classes.fieldset}>
          <EditorGenericFontSizeField formControl={form.control} />

          {/* Todo: Envelopes This is buggy. */}
          <FormField
            control={form.control}
            name="defaultValue"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Select default option</FormLabel>
                <FormControl>
                  <Select
                    {...field}
                    value={field.value ?? "-1"}
                    onValueChange={(value) => field.onChange(value === "-1" ? undefined : value)}
                  >
                    <SelectTrigger data-testid="field-form-defaultValue">
                      <SelectValue placeholder="Default Value" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {(formValues.values || [])
                        .filter((item) => item.value)
                        .map((item, index) => (
                          <SelectItem key={index} value={item.value || ""}>
                            {item.value}
                          </SelectItem>
                        ))}

                      <SelectItem value="-1">Default Value</SelectItem>
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Box mt={4}>
            <EditorGenericRequiredField formControl={form.control} />
          </Box>

          <EditorGenericReadOnlyField formControl={form.control} />

          <EditorFormValuesSection title="Dropdown values" onAdd={addValue}>
            <EditorFormValueList>
              {(formValues.values || []).map((value, index) => (
                <Group
                  component="li"
                  key={`dropdown-value-${index}`}
                  gap={8}
                  wrap="nowrap"
                  align="flex-start"
                >
                  <FormField
                    control={form.control}
                    name={`values.${index}.value`}
                    render={({ field }) => (
                      <FormItem className={classes.grow}>
                        <FormControl>
                          <Input data-testid={`field-form-values-${index}-value`} {...field} />
                        </FormControl>
                        <FormMessage />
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
