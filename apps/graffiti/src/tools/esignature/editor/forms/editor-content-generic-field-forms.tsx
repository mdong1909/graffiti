import {
  CONTENT_MAX_STROKE_WIDTH,
  CONTENT_MIN_STROKE_WIDTH,
  DEFAULT_CONTENT_TEXT_COLOR,
} from "@graffiti/shared/types/envelope-content-meta.ts";
import { Group, Input, Stack, Text, TextInput, Select, Slider } from "@mantine/core";
import type { Control } from "react-hook-form";
import { Controller } from "react-hook-form";

import { ColorField } from "~/client/ui/color-field";

import classes from "./editor-form.module.css";

// Can't seem to get the non-any type to work with correct types.
// Eg Control<{ fontSize?: number } doesn't seem to work when there are required items.
// oxlint-disable-next-line typescript/no-explicit-any -- See above
type FormControlType = Control<any>;

type GenericContentFieldProps = {
  formControl: FormControlType;
  className?: string;
};

export const EditorContentColorField = ({
  formControl,
  className,
  name = "color",
  label,
  defaultColor = DEFAULT_CONTENT_TEXT_COLOR,
}: GenericContentFieldProps & {
  name?: string;
  label?: React.ReactNode;
  defaultColor?: string;
}) => {
  return (
    <Controller
      control={formControl}
      name={name}
      render={({ field, fieldState }) => (
        <ColorField
          className={className}
          label={label ?? "Color"}
          error={fieldState.error?.message}
          data-testid={`content-form-${name}`}
          value={typeof field.value === "string" ? field.value : defaultColor}
          onChange={field.onChange}
        />
      )}
    />
  );
};

export const EditorContentStrokeWidthField = ({
  formControl,
  className,
}: GenericContentFieldProps) => {
  return (
    <Controller
      control={formControl}
      name="strokeWidth"
      render={({ field, fieldState }) => (
        <TextInput
          label="Thickness"
          error={fieldState.error?.message}
          className={className}
          data-testid="content-form-strokeWidth"
          type="number"
          min={CONTENT_MIN_STROKE_WIDTH}
          max={CONTENT_MAX_STROKE_WIDTH}
          step={0.5}
          placeholder="Thickness"
          {...field}
          onChange={(e) => {
            field.onChange(Number(e.target.value));
          }}
        />
      )}
    />
  );
};

export const EditorContentStrokeStyleField = ({
  formControl,
  className,
}: GenericContentFieldProps) => {
  return (
    <Controller
      control={formControl}
      name="strokeStyle"
      render={({ field, fieldState }) => (
        <Select
          label="Style"
          error={fieldState.error?.message}
          allowDeselect={false}
          data={[
            { value: "solid", label: "Solid" },
            { value: "dashed", label: "Dashed" },
            { value: "dotted", label: "Dotted" },
          ]}
          {...field}
          onChange={field.onChange}
          className={className}
          data-testid="content-form-strokeStyle"
          placeholder="Select style"
        />
      )}
    />
  );
};

export const EditorContentOpacityField = ({
  formControl,
  className,
  name = "fillOpacity",
  label,
}: GenericContentFieldProps & {
  name?: string;
  label?: React.ReactNode;
}) => {
  return (
    <Controller
      control={formControl}
      name={name}
      render={({ field, fieldState }) => {
        const percentage = Math.round((field.value ?? 1) * 100);

        return (
          <Stack gap={6} className={className}>
            <Group justify="space-between">
              <Input.Label labelElement="div">{label ?? "Opacity"}</Input.Label>
              <Text component="span" ff="monospace" size="sm" c="dimmed">
                {percentage}%
              </Text>
            </Group>
            <Slider
              size="sm"
              label={null}
              data-testid={`content-form-${name}`}
              className={classes.sliderSpacing}
              min={0}
              max={100}
              step={1}
              value={percentage}
              onChange={(value) => field.onChange(value / 100)}
            />
            {fieldState.error?.message && <Input.Error>{fieldState.error.message}</Input.Error>}
          </Stack>
        );
      }}
    />
  );
};
