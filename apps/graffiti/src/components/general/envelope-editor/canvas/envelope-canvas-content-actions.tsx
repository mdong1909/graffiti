import type { TLocalContent } from "@graffiti/lib/client-only/hooks/use-editor-contents";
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
} from "@graffiti/lib/types/envelope-content-meta";
import { cn } from "@graffiti/ui/lib/utils";
import { ColorPicker } from "@graffiti/ui/primitives/color-picker";
import { FormField } from "@graffiti/ui/primitives/form/form";
import { Popover, PopoverContent, PopoverTrigger } from "@graffiti/ui/primitives/popover";
import { Slider } from "@graffiti/ui/primitives/slider";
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
import { match } from "ts-pattern";

import { DEFAULT_ENABLED_FILL_COLOR } from "~/components/forms/editor/editor-content-shape-form";
import { ContentImageUploadDialog } from "~/components/general/envelope-editor/content-image-upload-dialog";
import { useContentSettingsForm } from "~/components/general/envelope-editor/content-settings-form-provider";
import type {
  TContentHighlightFormSchema,
  TContentLineFormSchema,
  TContentShapeFormSchema,
  TContentTextFormSchema,
} from "~/components/general/envelope-editor/content-settings-form-provider";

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
      <FormField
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

      <FormField
        control={form.control}
        name="fontSize"
        render={({ field }) => (
          <FontSizeAction
            value={field.value ?? DEFAULT_CONTENT_FONT_SIZE}
            onChange={field.onChange}
          />
        )}
      />

      <FormField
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

      <FormField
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
      <FormField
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

      <FormField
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
      <FormField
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

      <FormField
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

      <FormField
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
    <FormField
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

const ColorAction = ({ title, value, defaultValue, onChange }: ColorActionProps) => {
  return (
    <ColorPicker
      value={value ?? ""}
      defaultValue={defaultValue}
      onChange={onChange}
      trigger={
        <button type="button" title={title} className={classes.colorButton}>
          <span className={classes.colorSwatch} style={{ backgroundColor: value ?? "transparent" }}>
            {!value && <span className={classes.colorSwatchEmpty} />}
          </span>
        </button>
      }
    />
  );
};

type FontSizeActionProps = {
  value: number;
  onChange: (fontSize: number) => void;
};

const FontSizeAction = ({ value, onChange }: FontSizeActionProps) => {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" title="Font size" className={classes.actionButton}>
          <TextAaIcon size={14} />
        </button>
      </PopoverTrigger>

      <PopoverContent
        className={classes.sliderPopover}
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <div className={classes.sliderHeader}>
          <span className={classes.sliderLabel}>Font size</span>
          <span className={classes.tabularNums}>{value}</span>
        </div>

        <Slider
          value={[value]}
          min={CONTENT_MIN_FONT_SIZE}
          max={CONTENT_MAX_FONT_SIZE}
          step={1}
          onValueChange={([fontSize]) => onChange(fontSize)}
        />
      </PopoverContent>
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
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" title={title} className={classes.actionButton}>
          <CurrentIcon size={14} />
        </button>
      </PopoverTrigger>

      <PopoverContent
        className={classes.choicePopover}
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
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
      </PopoverContent>
    </Popover>
  );
};

type StrokeWidthActionProps = {
  value: number;
  onChange: (width: number) => void;
};

const StrokeWidthAction = ({ value, onChange }: StrokeWidthActionProps) => {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="Thickness"
          className={cn(classes.actionButton, classes.strokeButton)}
        >
          <span
            className={classes.strokeSample}
            style={{ height: Math.max(1.5, Math.min(value, 6)) }}
          />
        </button>
      </PopoverTrigger>

      <PopoverContent
        className={classes.sliderPopover}
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <div className={classes.sliderHeader}>
          <span className={classes.sliderLabel}>Thickness</span>
          <span className={classes.tabularNums}>{value}</span>
        </div>

        <Slider
          value={[value]}
          min={CONTENT_MIN_STROKE_WIDTH}
          max={CONTENT_MAX_STROKE_WIDTH}
          step={0.5}
          onValueChange={([width]) => onChange(width)}
        />
      </PopoverContent>
    </Popover>
  );
};
