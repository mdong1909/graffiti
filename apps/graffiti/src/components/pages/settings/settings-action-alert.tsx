import { Text } from '@mantine/core';
import type { ReactNode } from 'react';

import classes from './settings-action-alert.module.css';

export type SettingsActionAlertProps = {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  variant?: 'neutral' | 'destructive' | 'warning';
  className?: string;
};

/**
 * A settings row: what it is on the left, its action on the right (stacked on phones). It's a row
 * rather than a `Notice`, so a page of them doesn't repeat the same icon down its side.
 */
export const SettingsActionAlert = ({
  title,
  description,
  children,
  action,
  variant = 'neutral',
  className,
}: SettingsActionAlertProps) => (
  <div className={className ? `${classes.root} ${className}` : classes.root} data-variant={variant}>
    <div className={classes.text}>
      <Text component="h5" size="sm" fw={600} className={classes.title}>
        {title}
      </Text>
      <Text component="div" size="sm" className={classes.description}>
        {description ?? children}
      </Text>
    </div>

    {action}
  </div>
);
