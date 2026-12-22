import { DEFAULT_CONTENT_HIGHLIGHT_COLOR } from "@graffiti/shared/types/envelope-content-meta.ts";

import { useContentSettingsForm } from "~/components/general/envelope-editor/content-settings-form-provider";
import type { TContentHighlightFormSchema } from "~/components/general/envelope-editor/content-settings-form-provider";

import {
  EditorContentColorField,
  EditorContentOpacityField,
} from "./editor-content-generic-field-forms";

import classes from "./editor-form.module.css";

export const EditorContentHighlightForm = () => {
  const { form, isReady } = useContentSettingsForm<TContentHighlightFormSchema>();

  if (!isReady) {
    return null;
  }

  return (
    <div>
      <fieldset className={classes.fieldset}>
        <EditorContentColorField
          formControl={form.control}
          defaultColor={DEFAULT_CONTENT_HIGHLIGHT_COLOR}
        />

        <EditorContentOpacityField formControl={form.control} name="fillOpacity" />
      </fieldset>
    </div>
  );
};
