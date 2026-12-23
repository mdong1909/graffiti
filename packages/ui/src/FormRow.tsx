import { useId } from "react";
import type { ReactNode } from "react";

import { HelpTip } from "./HelpTip.tsx";

import classes from "./Overlay.module.css";

/** The ids a `FormRow` gives its label and description, for its control. */
export type FormRowIds = { labelId: string; descriptionId: string | undefined };

/**
 * A setting in a `FormSection` or a `<Section card>`: its name and a line on what it does on the left, the control
 * on the right. For switches, short selects, segmented controls and buttons that open a
 * picker. Text fields keep their own label above them; a row has no room for one beside it.
 * Pass the control as a function to label it with the row:
 * `{({ labelId, descriptionId }) => <Switch aria-labelledby={labelId} aria-describedby={descriptionId} />}`.
 */
export function FormRow({
  label,
  extra,
  labelId,
  description,
  error = false,
  help,
  "data-testid": testId,
  children,
}: {
  label: string;
  /** After the label: a badge, or a tip of its own. */
  extra?: ReactNode | undefined;
  /** The label's id, when the caller needs to know it. One is made up when left out. */
  labelId?: string | undefined;
  description?: ReactNode | undefined;
  /** Shows the description as an error, or what went wrong in its place. */
  error?: boolean | string | undefined;
  /** A HelpTip's words, for a term the description can't explain. */
  help?: ReactNode | undefined;
  "data-testid"?: string | undefined;
  children: ReactNode | ((ids: FormRowIds) => ReactNode);
}) {
  const id = useId();
  const words = typeof error === "string" && error ? error : description;
  const ids: FormRowIds = {
    labelId: labelId ?? `${id}-label`,
    descriptionId: words ? `${id}-description` : undefined,
  };
  return (
    <div className={classes.row} data-form-row data-testid={testId}>
      <div className={classes.rowText}>
        <div className={classes.rowLabel}>
          <span id={ids.labelId}>{label}</span>
          {extra}
          {help && <HelpTip label={`About ${label}`}>{help}</HelpTip>}
        </div>
        {words && (
          <div
            id={ids.descriptionId}
            className={classes.rowDescription}
            data-error={error || undefined}
          >
            {words}
          </div>
        )}
      </div>
      <div className={classes.rowControl}>
        {typeof children === "function" ? children(ids) : children}
      </div>
    </div>
  );
}
