import { Select } from "@mantine/core";
import { clsx } from "clsx";

import classes from "./signature-pad.module.css";

const COLORS = [
  { value: "black", label: "Black" },
  { value: "red", label: "Red" },
  { value: "blue", label: "Blue" },
  { value: "green", label: "Green" },
];

export type SignaturePadColorPickerProps = {
  selectedColor: string;
  setSelectedColor: (color: string) => void;
  className?: string;
};

export const SignaturePadColorPicker = ({
  selectedColor,
  setSelectedColor,
  className,
}: SignaturePadColorPickerProps) => {
  return (
    <div className={clsx(classes.colorPicker, className)}>
      <Select
        aria-label="Signature color"
        variant="unstyled"
        size="xs"
        w={88}
        allowDeselect={false}
        data={COLORS}
        value={selectedColor}
        onChange={(color) => {
          if (color !== null) {
            setSelectedColor(color);
          }
        }}
        leftSection={<div className={classes.swatch} data-color={selectedColor} />}
        renderOption={({ option }) => (
          <div className={classes.colorOption}>
            <div className={classes.swatch} data-color={option.value} />
            {option.label}
          </div>
        )}
        comboboxProps={{ position: "bottom-end", width: 112 }}
      />
    </div>
  );
};
