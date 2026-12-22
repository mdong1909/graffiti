import { useId } from "react";
import type { ReactNode } from "react";

import classes from "./form-row.module.css";

/** The ids a `FormRow` gives its label and description, for its control. */
type FormRowIds = { labelId: string; descriptionId: string | undefined };

type FormRowProps = {
  label: ReactNode;
  description?: ReactNode;
  /** Shows the description as an error. */
  error?: ReactNode;
  /**
   * The control. Pass a function to label it with the row:
   * `{({ labelId, descriptionId }) => <Switch aria-labelledby={labelId} aria-describedby={descriptionId} />}`.
   */
  children: ReactNode | ((ids: FormRowIds) => ReactNode);
  "data-testid"?: string;
};

/**
 * A setting in a form: its name and a line on what it does on the left, the control on the
 * right. For switches, short selects, segmented controls and buttons that open a picker; text
 * fields keep their own label above them. In a `Section` card it's padded like a row.
 */
export const FormRow = ({
  label,
  description,
  error,
  children,
  "data-testid": testId,
}: FormRowProps) => {
  const id = useId();
  const ids: FormRowIds = {
    labelId: `${id}-label`,
    descriptionId: description || error ? `${id}-description` : undefined,
  };

  return (
    <div className={classes.row} data-testid={testId}>
      <div className={classes.text}>
        <div id={ids.labelId} className={classes.label}>
          {label}
        </div>
        {(error || description) && (
          <div
            id={ids.descriptionId}
            className={classes.description}
            data-error={error ? true : undefined}
          >
            {error || description}
          </div>
        )}
      </div>

      <div className={classes.control}>
        {typeof children === "function" ? children(ids) : children}
      </div>
    </div>
  );
};
