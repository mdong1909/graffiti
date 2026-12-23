import type { TLocalContent } from "@graffiti/client/hooks/use-editor-contents.ts";
import {
  CONTENT_MAX_FONT_SIZE,
  CONTENT_MAX_STROKE_WIDTH,
  CONTENT_MIN_FONT_SIZE,
  CONTENT_MIN_STROKE_WIDTH,
  DEFAULT_CONTENT_FONT_SIZE,
  DEFAULT_CONTENT_HIGHLIGHT_COLOR,
  DEFAULT_CONTENT_STROKE_COLOR,
  DEFAULT_CONTENT_STROKE_WIDTH,
  DEFAULT_CONTENT_TEXT_ALIGN,
  DEFAULT_CONTENT_TEXT_COLOR,
  DEFAULT_CONTENT_VERTICAL_ALIGN,
  EnvelopeContentType,
} from "@graffiti/shared/types/envelope-content-meta.ts";
import { Popover } from "@graffiti/ui/Popover";
import { ColorPicker, Slider, Stack } from "@mantine/core";
import {
  AlignBottomIcon,
  AlignCenterVerticalIcon,
  AlignTopIcon,
  ImageSquareIcon,
  TextAaIcon,
  TextAlignCenterIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { Controller } from "react-hook-form";
import { match } from "ts-pattern";

import { ColorField } from "~/client/ui/color-field";

import { ContentImageUploadDialog } from "../content-image-upload-dialog";
import { useContentSettingsForm } from "../content-settings-form-provider";
import type {
  TContentHighlightFormSchema,
  TContentLineFormSchema,
  TContentShapeFormSchema,
  TContentTextFormSchema,
} from "../content-settings-form-provider";
import { DEFAULT_ENABLED_FILL_COLOR } from "../forms/editor-content-shape-form";
import {
  EnvelopeCanvasActionButton,
  EnvelopeCanvasActionDivider,
} from "./envelope-canvas-action-bar";

import classes from "./envelope-canvas.module.css";

type EnvelopeCanvasContentActionsProps = {
  content: TLocalContent;
};

/**
 * The style actions are fields of the selected content's settings form, the
 * same form the sidebar edits, so the two never disagree.
 */
export const EnvelopeCanvasContentActions = ({ content }: EnvelopeCanvasContentActionsProps) => {
  const { content: formContent, isReady } = useContentSettingsForm();

  // The canvas selection and the settings form follow each other, but guard
  // against a render in between so a stale selection never edits another
  // content's form.
  if (formContent?.formId !== content.formId || !isReady) {
    return null;
  }

  const actions = match(content.contentMeta)
    .with({ type: EnvelopeContentType.TEXT }, () => <TextContentActions />)
    .with({ type: EnvelopeContentType.LINE }, () => <LineContentActions />)
    .with({ type: EnvelopeContentType.SHAPE }, () => <ShapeContentActions />)
    .with({ type: EnvelopeContentType.HIGHLIGHT }, () => <HighlightContentActions />)
    .with({ type: EnvelopeContentType.IMAGE }, () => (
      <EnvelopeCanvasActionButton
        title={content.dataContentId ? "Replace image" : "Upload image"}
        icon={ImageSquareIcon}
        onClick={() => void ContentImageUploadDialog.call({ formId: content.formId })}
      />
    ))
    .exhaustive();

  return (
    <>
      {actions}
      <EnvelopeCanvasActionDivider />
    </>
  );
};

const TextContentActions = () => {
  const { form } = useContentSettingsForm<TContentTextFormSchema>();

  return (
    <>
      <Controller
        control={form.control}
        name="color"
        render={({ field }) => (
          <ColorAction
            title="Text color"
            value={field.value ?? DEFAULT_CONTENT_TEXT_COLOR}
            onChange={field.onChange}
          />
        )}
      />

      <Controller
        control={form.control}
        name="fontSize"
        render={({ field }) => (
          <FontSizeAction
            value={field.value ?? DEFAULT_CONTENT_FONT_SIZE}
            onChange={field.onChange}
          />
        )}
      />

      <Controller
        control={form.control}
        name="textAlign"
        render={({ field }) => (
          <ChoiceAction
            title="Text align"
            value={field.value ?? DEFAULT_CONTENT_TEXT_ALIGN}
            options={[
              { value: "left", icon: TextAlignLeftIcon, label: "Left" },
              { value: "center", icon: TextAlignCenterIcon, label: "Center" },
              { value: "right", icon: TextAlignRightIcon, label: "Right" },
            ]}
            onChange={field.onChange}
          />
        )}
      />

      <Controller
        control={form.control}
        name="verticalAlign"
        render={({ field }) => (
          <ChoiceAction
            title="Vertical align"
            value={field.value ?? DEFAULT_CONTENT_VERTICAL_ALIGN}
            options={[
              { value: "top", icon: AlignTopIcon, label: "Top" },
              { value: "middle", icon: AlignCenterVerticalIcon, label: "Middle" },
              { value: "bottom", icon: AlignBottomIcon, label: "Bottom" },
            ]}
            onChange={field.onChange}
          />
        )}
      />
    </>
  );
};

const LineContentActions = () => {
  const { form } = useContentSettingsForm<TContentLineFormSchema>();

  return (
    <>
      <Controller
        control={form.control}
        name="strokeColor"
        render={({ field }) => (
          <ColorAction
            title="Line color"
            value={field.value ?? DEFAULT_CONTENT_STROKE_COLOR}
            onChange={field.onChange}
          />
        )}
      />

      <Controller
        control={form.control}
        name="strokeWidth"
        render={({ field }) => (
          <StrokeWidthAction
            value={field.value ?? DEFAULT_CONTENT_STROKE_WIDTH}
            onChange={field.onChange}
          />
        )}
      />
    </>
  );
};

const ShapeContentActions = () => {
  const { form } = useContentSettingsForm<TContentShapeFormSchema>();

  return (
    <>
      <Controller
        control={form.control}
        name="strokeColor"
        render={({ field }) => (
          <ColorAction
            title="Border color"
            value={field.value ?? DEFAULT_CONTENT_STROKE_COLOR}
            onChange={field.onChange}
          />
        )}
      />

      <Controller
        control={form.control}
        name="fillColor"
        render={({ field }) => (
          <ColorAction
            title={field.value ? "Fill color" : "Add fill"}
            value={field.value}
            defaultValue={DEFAULT_ENABLED_FILL_COLOR}
            onChange={field.onChange}
          />
        )}
      />

      <Controller
        control={form.control}
        name="strokeWidth"
        render={({ field }) => (
          <StrokeWidthAction
            value={field.value ?? DEFAULT_CONTENT_STROKE_WIDTH}
            onChange={field.onChange}
          />
        )}
      />
    </>
  );
};

const HighlightContentActions = () => {
  const { form } = useContentSettingsForm<TContentHighlightFormSchema>();

  return (
    <Controller
      control={form.control}
      name="color"
      render={({ field }) => (
        <ColorAction
          title="Highlight color"
          value={field.value ?? DEFAULT_CONTENT_HIGHLIGHT_COLOR}
          onChange={field.onChange}
        />
      )}
    />
  );
};

type ColorActionProps = {
  title: string;

  value: string | null;

  defaultValue?: string;

  onChange: (color: string) => void;
};

const ColorAction = ({ title, value, defaultValue = "#000000", onChange }: ColorActionProps) => (
  <Popover label={title}>
    <Popover.Target>
      <button type="button" title={title} className={classes.colorButton}>
        <span className={classes.colorSwatch} style={{ backgroundColor: value ?? "transparent" }}>
          {!value && <span className={classes.colorSwatchEmpty} />}
        </span>
      </button>
    </Popover.Target>

    <Popover.Dropdown>
      <Stack gap="sm">
        <ColorPicker format="hex" value={value ?? defaultValue} onChange={onChange} />
        <ColorField
          aria-label={title}
          withPicker={false}
          withEyeDropper={false}
          value={value ?? defaultValue}
          onChange={onChange}
        />
      </Stack>
    </Popover.Dropdown>
  </Popover>
);

type FontSizeActionProps = {
  value: number;
  onChange: (fontSize: number) => void;
};

const FontSizeAction = ({ value, onChange }: FontSizeActionProps) => {
  return (
    <Popover label="Font size">
      <Popover.Target>
        <button type="button" title="Font size" className={classes.actionButton}>
          <TextAaIcon size={14} />
        </button>
      </Popover.Target>

      <Popover.Dropdown className={classes.sliderPopover}>
        <div className={classes.sliderHeader}>
          <span className={classes.sliderLabel}>Font size</span>
          <span className={classes.tabularNums}>{value}</span>
        </div>

        <Slider
          size="sm"
          label={null}
          value={value}
          min={CONTENT_MIN_FONT_SIZE}
          max={CONTENT_MAX_FONT_SIZE}
          step={1}
          onChange={(fontSize) => onChange(fontSize)}
        />
      </Popover.Dropdown>
    </Popover>
  );
};

type ChoiceActionProps<T extends string> = {
  title: string;
  value: T;
  options: Array<{ value: T; icon: Icon; label: string }>;
  onChange: (value: T) => void;
};

const ChoiceAction = <T extends string>({
  title,
  value,
  options,
  onChange,
}: ChoiceActionProps<T>) => {
  const current = options.find((option) => option.value === value) ?? options[0];
  const CurrentIcon = current.icon;

  return (
    <Popover label={title}>
      <Popover.Target>
        <button type="button" title={title} className={classes.actionButton}>
          <CurrentIcon size={14} />
        </button>
      </Popover.Target>

      <Popover.Dropdown className={classes.choicePopover}>
        {options.map((option) => {
          const OptionIcon = option.icon;

          return (
            <button
              key={option.value}
              type="button"
              title={option.label}
              aria-pressed={option.value === value}
              onClick={() => onChange(option.value)}
              className={classes.actionButton}
            >
              <OptionIcon size={16} />
            </button>
          );
        })}
      </Popover.Dropdown>
    </Popover>
  );
};

type StrokeWidthActionProps = {
  value: number;
  onChange: (width: number) => void;
};

const StrokeWidthAction = ({ value, onChange }: StrokeWidthActionProps) => {
  return (
    <Popover label="Thickness">
      <Popover.Target>
        <button
          type="button"
          title="Thickness"
          className={clsx(classes.actionButton, classes.strokeButton)}
        >
          <span
            className={classes.strokeSample}
            style={{ height: Math.max(1.5, Math.min(value, 6)) }}
          />
        </button>
      </Popover.Target>

      <Popover.Dropdown className={classes.sliderPopover}>
        <div className={classes.sliderHeader}>
          <span className={classes.sliderLabel}>Thickness</span>
          <span className={classes.tabularNums}>{value}</span>
        </div>

        <Slider
          size="sm"
          label={null}
          value={value}
          min={CONTENT_MIN_STROKE_WIDTH}
          max={CONTENT_MAX_STROKE_WIDTH}
          step={0.5}
          onChange={(width) => onChange(width)}
        />
      </Popover.Dropdown>
    </Popover>
  );
};
