import { DEFAULT_CONTENT_STROKE_COLOR } from "@graffiti/shared/types/envelope-content-meta.ts";
import { Group } from "@mantine/core";

import { useContentSettingsForm } from "~/components/general/envelope-editor/content-settings-form-provider";
import type { TContentLineFormSchema } from "~/components/general/envelope-editor/content-settings-form-provider";

import {
  EditorContentColorField,
  EditorContentStrokeStyleField,
  EditorContentStrokeWidthField,
} from "./editor-content-generic-field-forms";

import classes from "./editor-form.module.css";

export const EditorContentLineForm = () => {
  const { form, isReady } = useContentSettingsForm<TContentLineFormSchema>();

  if (!isReady) {
    return null;
  }

  return (
    <div>
      <fieldset className={classes.fieldset}>
        <Group grow gap="md" wrap="nowrap" align="flex-start">
          <EditorContentStrokeWidthField formControl={form.control} />

          <EditorContentStrokeStyleField formControl={form.control} />
        </Group>

        <EditorContentColorField
          formControl={form.control}
          name="strokeColor"
          defaultColor={DEFAULT_CONTENT_STROKE_COLOR}
        />
      </fieldset>
    </div>
  );
};
