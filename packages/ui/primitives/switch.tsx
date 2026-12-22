import { Switch as MantineSwitch } from "@mantine/core";
import * as React from "react";

import { cn } from "../lib/utils";

import classes from "./switch.module.css";

type SwitchProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "checked" | "size" | "type"
> & {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
};

// Radix's API on Mantine's switch, with `aria-checked` and `data-state` kept for the E2E fixtures.
const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  ({ checked, onCheckedChange, onChange, className, ...props }, ref) => (
    <MantineSwitch
      ref={ref}
      size="md"
      classNames={{ root: cn(classes.root, className), input: classes.input }}
      checked={checked}
      aria-checked={checked}
      data-state={checked ? "checked" : "unchecked"}
      onChange={(event) => {
        onChange?.(event);
        onCheckedChange?.(event.currentTarget.checked);
      }}
      {...props}
    />
  ),
);

Switch.displayName = "Switch";

export { Switch };
