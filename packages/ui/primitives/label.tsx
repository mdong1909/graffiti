import { Input } from "@mantine/core";
import * as React from "react";

import classes from "./label.module.css";

type LabelProps = React.LabelHTMLAttributes<HTMLLabelElement> & {
  required?: boolean;
};

// Mantine's own required mark is `aria-hidden`; this one stays in the label's name ("Team Name*"), as before.
const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ children, required, ...props }, ref) => (
    <Input.Label ref={ref} {...props}>
      {children}
      {required && <span className={classes.required}>*</span>}
    </Input.Label>
  ),
);

Label.displayName = "Label";

export { Label };
