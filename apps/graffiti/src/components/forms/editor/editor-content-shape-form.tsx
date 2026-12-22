import {
  DEFAULT_CONTENT_STROKE_COLOR,
  EnvelopeContentShapeType,
  EnvelopeContentType,
} from "@graffiti/shared/types/envelope-content-meta.ts";
import { FormControl, FormItem, FormLabel } from "@graffiti/ui/primitives/form/form";
import { Switch } from "@graffiti/ui/primitives/switch";
import { Group } from "@mantine/core";
import { useWatch } from "react-hook-form";
import { match } from "ts-pattern";

import { useContentSettingsForm } from "~/components/general/envelope-editor/content-settings-form-provider";
import type { TContentShapeFormSchema } from "~/components/general/envelope-editor/content-settings-form-provider";

import {
  EditorContentColorField,
  EditorContentOpacityField,
  EditorContentStrokeStyleField,
  EditorContentStrokeWidthField,
} from "./editor-content-generic-field-forms";

import classes from "./editor-form.module.css";

/**
 * The fill color used when the fill is first enabled.
 *
 * Todo: Contents
 */
export const DEFAULT_ENABLED_FILL_COLOR = "#e5e7eb";

export const EditorContentShapeForm = () => {
  const { form, content, isReady } = useContentSettingsForm<TContentShapeFormSchema>();

  const fillColor = useWatch({ control: form.control, name: "fillColor" });

  const hasFill = Boolean(fillColor);

  const onFillToggle = (enabled: boolean) => {
    form.setValue("fillColor", enabled ? DEFAULT_ENABLED_FILL_COLOR : null, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  if (!isReady || content?.contentMeta.type !== EnvelopeContentType.SHAPE) {
    return null;
  }

  return (
    <div>
      {match(content.contentMeta.shape)
        .with(EnvelopeContentShapeType.RECTANGLE, () => (
          <fieldset className={classes.fieldset}>
            <Group grow gap="md" wrap="nowrap" align="flex-start">
              <EditorContentStrokeWidthField formControl={form.control} />

              <EditorContentStrokeStyleField formControl={form.control} />
            </Group>

            <EditorContentColorField
              formControl={form.control}
              name="strokeColor"
              label="Border Color"
              defaultColor={DEFAULT_CONTENT_STROKE_COLOR}
            />

            <FormItem>
              <Group mt={4} justify="space-between">
                <FormLabel>Fill</FormLabel>
                <FormControl>
                  <Switch
                    data-testid="content-form-fill"
                    checked={hasFill}
                    onCheckedChange={onFillToggle}
                  />
                </FormControl>
              </Group>
            </FormItem>

            {hasFill && (
              <>
                <EditorContentColorField
                  formControl={form.control}
                  name="fillColor"
                  label="Fill Color"
                  defaultColor={DEFAULT_ENABLED_FILL_COLOR}
                />

                <EditorContentOpacityField
                  formControl={form.control}
                  name="fillOpacity"
                  label="Fill Opacity"
                />
              </>
            )}
          </fieldset>
        ))
        .exhaustive()}
    </div>
  );
};
