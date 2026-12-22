import { Textarea as MantineTextarea } from "@mantine/core";
import * as React from "react";

import { useCallerAria } from "./use-caller-aria";

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

// As with `Input`, callers' classes style the field itself rather than Mantine's wrapper.
const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, forwardedRef) => {
    const ref = useCallerAria(forwardedRef, {
      "aria-describedby": props["aria-describedby"],
      "aria-invalid": props["aria-invalid"],
    });

    return (
      <MantineTextarea
        ref={ref}
        size="sm"
        minRows={3}
        classNames={{ input: className }}
        error={props["aria-invalid"] === true || props["aria-invalid"] === "true"}
        {...props}
      />
    );
  },
);

Textarea.displayName = "Textarea";

export { Textarea };
