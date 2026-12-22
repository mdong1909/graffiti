import type { ReactNode } from 'react';

import classes from './settings-row.module.css';

type SettingsRowProps = {
  label: ReactNode;
  /** Beside the label: what kind of setting it is, or its state (Enabled, Not set up). */
  badge?: ReactNode;
  /** A line on what it does. */
  description?: ReactNode;
  /** The setting's current value, to read at a glance. */
  value?: ReactNode;
  /** What changes it: a button, a switch, a menu. */
  actions?: ReactNode;
  /** Opens under the row, for its editor or a list of what it holds. */
  detail?: ReactNode;
  /** `danger` for a row whose action can't be undone, like deleting the account. */
  tone?: 'danger';
  id?: string;
  'data-testid'?: string;
};

/**
 * One setting in a `Section` card: its name and a line on what it does on the left, its value and
 * what changes it on the right. On phones the right side drops under the text.
 */
export const SettingsRow = ({
  label,
  badge,
  description,
  value,
  actions,
  detail,
  tone,
  id,
  'data-testid': testId,
}: SettingsRowProps) => (
  <div id={id} className={classes.row} data-tone={tone} data-testid={testId}>
    <div className={classes.main}>
      <div className={classes.text}>
        <h3 className={classes.label}>
          {label}
          {badge}
        </h3>
        {description && <div className={classes.description}>{description}</div>}
      </div>

      {(value || actions) && (
        <div className={classes.end}>
          {value && <div className={classes.value}>{value}</div>}
          {actions}
        </div>
      )}
    </div>

    {detail && <div className={classes.detail}>{detail}</div>}
  </div>
);
