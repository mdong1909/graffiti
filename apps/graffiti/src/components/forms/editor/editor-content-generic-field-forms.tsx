import {
  CONTENT_MAX_STROKE_WIDTH,
  CONTENT_MIN_STROKE_WIDTH,
  DEFAULT_CONTENT_TEXT_COLOR,
} from "@graffiti/shared/types/envelope-content-meta.ts";
import { ColorPicker } from "@graffiti/ui/primitives/color-picker";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { Slider } from "@graffiti/ui/primitives/slider";
import { Group, Text } from "@mantine/core";
import type { Control } from "react-hook-form";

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
    <FormField
      control={formControl}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>{label ?? <>Color</>}</FormLabel>
          <FormControl>
            <Group gap={12} wrap="nowrap">
              <ColorPicker
                data-testid={`content-form-${name}`}
                value={typeof field.value === "string" ? field.value : ""}
                defaultValue={defaultColor}
                onChange={(color) => field.onChange(color)}
              />

              <Text component="span" ff="monospace" size="xs" c="dimmed" tt="uppercase">
                {field.value ?? defaultColor}
              </Text>
            </Group>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};

export const EditorContentStrokeWidthField = ({
  formControl,
  className,
}: GenericContentFieldProps) => {
  return (
    <FormField
      control={formControl}
      name="strokeWidth"
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>Thickness</FormLabel>
          <FormControl>
            <Input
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
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};

export const EditorContentStrokeStyleField = ({
  formControl,
  className,
}: GenericContentFieldProps) => {
  return (
    <FormField
      control={formControl}
      name="strokeStyle"
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>Style</FormLabel>
          <FormControl>
            <Select {...field} onValueChange={field.onChange}>
              <SelectTrigger data-testid="content-form-strokeStyle">
                <SelectValue placeholder="Select style" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="solid">Solid</SelectItem>
                <SelectItem value="dashed">Dashed</SelectItem>
                <SelectItem value="dotted">Dotted</SelectItem>
              </SelectContent>
            </Select>
          </FormControl>
          <FormMessage />
        </FormItem>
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
    <FormField
      control={formControl}
      name={name}
      render={({ field }) => {
        const percentage = Math.round((field.value ?? 1) * 100);

        return (
          <FormItem className={className}>
            <Group justify="space-between">
              <FormLabel>{label ?? <>Opacity</>}</FormLabel>
              <Text component="span" ff="monospace" size="sm" c="dimmed">
                {percentage}%
              </Text>
            </Group>
            <FormControl>
              <Slider
                data-testid={`content-form-${name}`}
                className={classes.sliderSpacing}
                min={0}
                max={100}
                step={1}
                value={[percentage]}
                onValueChange={([value]) => field.onChange(value / 100)}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
};
