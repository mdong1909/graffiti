import { Slider as MantineSlider } from "@mantine/core";
import * as React from "react";

type SliderProps = Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "defaultValue" | "onChange" | "dir"
> & {
  value?: Array<number>;
  defaultValue?: Array<number>;
  onValueChange?: (value: Array<number>) => void;
  onValueCommit?: (value: Array<number>) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  name?: string;
};

// Radix's array-valued API on Mantine's single-thumb slider; every caller has one thumb.
const Slider = React.forwardRef<HTMLDivElement, SliderProps>(
  ({ value, defaultValue, onValueChange, onValueCommit, ...props }, ref) => (
    <MantineSlider
      ref={ref}
      size="sm"
      label={null}
      value={value?.[0]}
      defaultValue={defaultValue?.[0]}
      onChange={(next) => onValueChange?.([next])}
      onChangeEnd={(next) => onValueCommit?.([next])}
      {...props}
    />
  ),
);

Slider.displayName = "Slider";

export { Slider };
