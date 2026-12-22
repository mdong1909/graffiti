import { CONTENT_TEXT_MAX_LENGTH } from "@graffiti/shared/constants/envelope-content.ts";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Textarea } from "@graffiti/ui/primitives/textarea";
import { Group } from "@mantine/core";

import { useContentSettingsForm } from "~/components/general/envelope-editor/content-settings-form-provider";
import type { TContentTextFormSchema } from "~/components/general/envelope-editor/content-settings-form-provider";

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
        <FormField
          control={form.control}
          name="text"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Text</FormLabel>
              <FormControl>
                <Textarea
                  data-testid="content-form-text"
                  placeholder="Add text to the document"
                  rows={3}
                  maxLength={CONTENT_TEXT_MAX_LENGTH}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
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
