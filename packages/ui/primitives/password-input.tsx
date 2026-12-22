import { PasswordInput as MantinePasswordInput } from "@mantine/core";
import * as React from "react";

import type { InputProps } from "./input";

const PasswordInput = React.forwardRef<HTMLInputElement, Omit<InputProps, "type">>(
  ({ className, ...props }, ref) => {
    const [isVisible, setIsVisible] = React.useState(false);

    return (
      <MantinePasswordInput
        ref={ref}
        size="sm"
        classNames={{ innerInput: className }}
        error={props["aria-invalid"] === true || props["aria-invalid"] === "true"}
        visible={isVisible}
        onVisibilityChange={setIsVisible}
        // Mantine hides the toggle from assistive technology unless it is given props; it is named, as before.
        visibilityToggleButtonProps={{
          "aria-label": isVisible ? "Mask password" : "Reveal password",
        }}
        {...props}
      />
    );
  },
);

PasswordInput.displayName = "PasswordInput";

export { PasswordInput };
