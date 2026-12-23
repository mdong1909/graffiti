import { CONTENT_TEXT_MAX_LENGTH } from "@graffiti/shared/constants/envelope-content.ts";
import { Group, Textarea } from "@mantine/core";
import { Controller } from "react-hook-form";

import { useContentSettingsForm } from "../content-settings-form-provider";
import type { TContentTextFormSchema } from "../content-settings-form-provider";
import { EditorContentColorField } from "./editor-content-generic-field-forms";
import {
  EditorGenericFontSizeField,
  EditorGenericLetterSpacingField,
  EditorGenericLineHeightField,
  EditorGenericTextAlignField,
  EditorGenericVerticalAlignField,
} from "./editor-field-generic-field-forms";

import classes from "./editor-form.module.css";

export const EditorContentTextForm = () => {
  const { form, isReady } = useContentSettingsForm<TContentTextFormSchema>();

  if (!isReady) {
    return null;
  }

  return (
    <div>
      <fieldset className={classes.fieldset}>
        <Controller
          control={form.control}
          name="text"
          render={({ field, fieldState }) => (
            <Textarea
              label="Text"
              error={fieldState.error?.message}
              data-testid="content-form-text"
              placeholder="Add text to the document"
              rows={3}
              maxLength={CONTENT_TEXT_MAX_LENGTH}
              {...field}
            />
          )}
        />

        <Group grow gap="md" wrap="nowrap" align="flex-start">
          <EditorGenericFontSizeField formControl={form.control} />

          <EditorContentColorField formControl={form.control} />
        </Group>

        <Group grow gap="md" wrap="nowrap" align="flex-start">
          <EditorGenericTextAlignField formControl={form.control} />

          <EditorGenericVerticalAlignField formControl={form.control} />
        </Group>

        <Group grow gap="md" wrap="nowrap" align="flex-start">
          <EditorGenericLineHeightField formControl={form.control} />

          <EditorGenericLetterSpacingField formControl={form.control} />
        </Group>
      </fieldset>
    </div>
  );
};
