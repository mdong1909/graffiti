import type { ReactNode } from "react";

import classes from "./FieldGroup.module.css";

type FieldGroupProps = {
  /** Two fields side by side where there's room, for ones that belong together. */
  isPair?: boolean;
  children: ReactNode;
};

/** Fields with their labels above them, in a `<Section card>`. Its `FormRow`s go in the card directly. */
export const FieldGroup = ({ isPair = false, children }: FieldGroupProps) => (
  <div className={classes.group} data-pair={isPair || undefined}>
    {children}
  </div>
);
