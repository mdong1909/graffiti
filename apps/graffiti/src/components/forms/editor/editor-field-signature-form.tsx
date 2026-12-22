import { DEFAULT_SIGNATURE_TEXT_FONT_SIZE } from "@graffiti/shared/constants/pdf.ts";
import {
  FIELD_SIGNATURE_META_DEFAULT_VALUES,
  ZSignatureFieldMeta,
} from "@graffiti/shared/types/field-meta.ts";
import type { TSignatureFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { Form } from "@graffiti/ui/primitives/form/form";
import { Text } from "@mantine/core";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import { zodFormResolver } from "~/utils/zod-form-resolver";

import { EditorGenericFontSizeField } from "./editor-field-generic-field-forms";

import classes from "./editor-form.module.css";

const ZSignatureFieldFormSchema = ZSignatureFieldMeta.pick({
  fontSize: true,
  overflow: true,
});

type TSignatureFieldFormSchema = z.infer<typeof ZSignatureFieldFormSchema>;

type EditorFieldSignatureFormProps = {
  value: z.input<typeof ZSignatureFieldMeta> | undefined;
  onValueChange: (value: TSignatureFieldMeta) => void;
};

export const EditorFieldSignatureForm = ({
  value = {
    type: "signature",
  },
  onValueChange,
}: EditorFieldSignatureFormProps) => {
  const form = useForm<TSignatureFieldFormSchema>({
    resolver: zodFormResolver<TSignatureFieldFormSchema>(ZSignatureFieldFormSchema),
    mode: "onChange",
    defaultValues: {
      overflow: value.overflow || FIELD_SIGNATURE_META_DEFAULT_VALUES.overflow,
      fontSize: value.fontSize || DEFAULT_SIGNATURE_TEXT_FONT_SIZE,
    },
  });

  const { control } = form;

  const formValues = useWatch({
    control,
  });

  // Dupecode/Inefficient: Done because native isValid won't work for our usecase.
  useEffect(() => {
    const validatedFormValues = ZSignatureFieldFormSchema.safeParse(formValues);

    if (validatedFormValues.success) {
      onValueChange({
        type: "signature",
        ...validatedFormValues.data,
      });
    }
  }, [formValues]);

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset className={classes.fieldset}>
          <div>
            <EditorGenericFontSizeField formControl={form.control} />
            <Text mt={2} size="xs" c="dimmed">
              The typed signature font size
            </Text>
          </div>
        </fieldset>
      </form>
    </Form>
  );
};
