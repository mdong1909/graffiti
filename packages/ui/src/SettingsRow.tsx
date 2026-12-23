import type { ReactNode } from "react";

import classes from "./Settings.module.css";

/**
 * One setting in a `SettingsSection`. Its name with its `badges`, and a line on what it does;
 * then a panel with the `value`, the thing to see at a glance, a `caption` under it (where the
 * value comes from: who changed it and when), and the `actions` that change it beside it.
 * `tone` colors the panel by where the value stands. `detail` opens under it, for its editor.
 *
 * `panel={false}` leaves the panel out, for a row whose value is its controls (a switch with its
 * own label, menus) rather than something to read, so they line up with the text above them.
 */
export function SettingsRow({
  id,
  label,
  icon,
  badges,
  description,
  value,
  caption,
  captionTone,
  tone,
  panel = true,
  actions,
  detail,
  "data-testid": testId,
}: {
  /** Its anchor, so a link can point at it. */
  id?: string | undefined;
  label: ReactNode;
  /** A small icon before the name, like a lock for a value that only changes in code. */
  icon?: ReactNode | undefined;
  /** Beside the name: what kind of setting it is (who may change it, who can read it). */
  badges?: ReactNode | undefined;
  description?: ReactNode | undefined;
  /** Leave it out for a setting that is only its controls: they sit beside its name. */
  value?: ReactNode | undefined;
  /** Facts under the value, gapped apart: give each its own element, so a phrase stays one. */
  caption?: ReactNode | undefined;
  /** `warning` for a caption that says something's wrong. */
  captionTone?: "warning" | undefined;
  /** `danger` for a row whose action can't be undone, `accent` for a value someone changed, `warning` for one waiting on someone or not applying. */
  tone?: "accent" | "warning" | "danger" | undefined;
  /** Whether the value sits in a panel. */
  panel?: boolean | undefined;
  actions?: ReactNode | undefined;
  detail?: ReactNode | undefined;
  "data-testid"?: string | undefined;
}) {
  const head = (
    <div className={classes.rowHead}>
      <h3 className={classes.rowLabel} data-tone={tone === "danger" ? tone : undefined}>
        {icon}
        <span>{label}</span>
        {badges}
      </h3>
      {description && <div className={classes.rowDescription}>{description}</div>}
    </div>
  );
  return (
    <div id={id} className={classes.row} data-testid={testId}>
      {value === undefined ? (
        <div className={classes.rowMain}>
          {head}
          {actions && <div className={classes.valueActions}>{actions}</div>}
        </div>
      ) : (
        <>
          {head}
          <div className={classes.value} data-tone={tone} data-plain={panel ? undefined : true}>
            <div className={classes.valueMain}>
              {value}
              {caption && (
                <div className={classes.valueCaption} data-tone={captionTone}>
                  {caption}
                </div>
              )}
            </div>
            {actions && <div className={classes.valueActions}>{actions}</div>}
          </div>
        </>
      )}
      {detail && <div className={classes.rowDetail}>{detail}</div>}
    </div>
  );
}
