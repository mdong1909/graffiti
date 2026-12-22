import { Input as MantineInput } from "@mantine/core";
import * as React from "react";

import { useCallerAria } from "./use-caller-aria";

export type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "size">;

// Callers' classes style the field itself (`bg-background`, `pr-12`), so they go on the <input> rather than
// Mantine's wrapper around it.
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, forwardedRef) => {
    const ref = useCallerAria(forwardedRef, {
      "aria-describedby": props["aria-describedby"],
      "aria-invalid": props["aria-invalid"],
    });

    return (
      <MantineInput
        ref={ref}
        size="sm"
        classNames={{ input: className }}
        error={props["aria-invalid"] === true || props["aria-invalid"] === "true"}
        {...props}
      />
    );
  },
);

Input.displayName = "Input";

export { Input };
