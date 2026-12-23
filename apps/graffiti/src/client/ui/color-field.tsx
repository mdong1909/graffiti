import { ColorInput } from "@mantine/core";
import type { ColorInputProps } from "@mantine/core";
import { useState } from "react";

type ColorFieldProps = Omit<ColorInputProps, "value" | "defaultValue" | "onChange" | "format"> & {
  /** A hex color. */
  value: string;
  onChange: (color: string) => void;
};

/** A hex color to type or pick. A half-typed one stays in the field, so its form only ever holds a whole color. */
export const ColorField = ({ value, onChange, ...props }: ColorFieldProps) => {
  const [draft, setDraft] = useState(value);
  const [previousValue, setPreviousValue] = useState(value);

  if (value !== previousValue) {
    setPreviousValue(value);
    setDraft(value);
  }

  return (
    <ColorInput
      {...props}
      format="hex"
      value={draft}
      onChange={(next) => {
        setDraft(next);

        // Pasted colors often come without their #.
        const color = next.startsWith("#") ? next : `#${next}`;

        if (isWholeHexColor(color)) {
          onChange(color);
        }
      }}
    />
  );
};

const isWholeHexColor = (color: string) => /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color);
