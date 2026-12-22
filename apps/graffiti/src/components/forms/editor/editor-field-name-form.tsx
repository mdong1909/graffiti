import {
  DEFAULT_FIELD_FONT_SIZE,
  FIELD_DEFAULT_GENERIC_ALIGN,
  ZNameFieldMeta,
} from "@graffiti/shared/types/field-meta.ts";
import type { TNameFieldMeta as NameFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { Form } from "@graffiti/ui/primitives/form/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import {
  EditorGenericFontSizeField,
  EditorGenericTextAlignField,
} from "./editor-field-generic-field-forms";

import classes from "./editor-form.module.css";

const ZNameFieldFormSchema = ZNameFieldMeta.pick({
  fontSize: true,
  textAlign: true,
});

type TNameFieldFormSchema = z.infer<typeof ZNameFieldFormSchema>;

type EditorFieldNameFormProps = {
  value: NameFieldMeta | undefined;
  onValueChange: (value: NameFieldMeta) => void;
};

export const EditorFieldNameForm = ({
  value = {
    type: "name",
  },
  onValueChange,
}: EditorFieldNameFormProps) => {
  const form = useForm<TNameFieldFormSchema>({
    resolver: zodResolver(ZNameFieldFormSchema),
    mode: "onChange",
    defaultValues: {
      fontSize: value.fontSize || DEFAULT_FIELD_FONT_SIZE,
      textAlign: value.textAlign ?? FIELD_DEFAULT_GENERIC_ALIGN,
    },
  });

  const { control } = form;

  const formValues = useWatch({
    control,
  });

  // Dupecode/Inefficient: Done because native isValid won't work for our usecase.
  useEffect(() => {
    const validatedFormValues = ZNameFieldFormSchema.safeParse(formValues);

    if (validatedFormValues.success) {
      onValueChange({
        type: "name",
        ...validatedFormValues.data,
      });
    }
  }, [formValues]);

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset className={classes.fieldset}>
          <EditorGenericFontSizeField formControl={form.control} />

          <EditorGenericTextAlignField formControl={form.control} />
        </fieldset>
      </form>
    </Form>
  );
};
