import { Checkbox as MantineCheckbox } from "@mantine/core";
import * as React from "react";

type CheckboxProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "checked" | "defaultChecked" | "size" | "type"
> & {
  checked?: boolean | "indeterminate";
  defaultChecked?: boolean;
  // Method syntax, as Radix declared it, so callers that only take a boolean still type-check.
  onCheckedChange?(this: void, checked: boolean | "indeterminate"): void;
};

// Radix's API on Mantine's checkbox. `aria-checked` and `data-state` stay on the input, where the E2E fixtures
// read them.
const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ checked, onCheckedChange, onChange, className, ...props }, ref) => (
    <MantineCheckbox
      ref={ref}
      size="sm"
      className={className}
      checked={checked === undefined ? undefined : checked === true}
      indeterminate={checked === "indeterminate"}
      aria-checked={checked === "indeterminate" ? "mixed" : checked}
      data-state={checked === "indeterminate" ? "indeterminate" : checked ? "checked" : "unchecked"}
      onChange={(event) => {
        onChange?.(event);
        onCheckedChange?.(event.currentTarget.checked);
      }}
      {...props}
    />
  ),
);

Checkbox.displayName = "Checkbox";

export { Checkbox };
