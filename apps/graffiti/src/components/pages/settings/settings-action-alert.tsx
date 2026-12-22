import { cn } from '@graffiti/ui/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@graffiti/ui/primitives/alert';
import type { ReactNode } from 'react';

import classes from './settings-action-alert.module.css';

export type SettingsActionAlertProps = {
  title: ReactNode;
  description: ReactNode;
  action?: ReactNode;
  variant?: 'neutral' | 'destructive' | 'warning';
  className?: string;
};

/** A settings row drawn as an alert: what it is on the left, its action on the right (stacked on phones). */
export const SettingsActionAlert = ({
  title,
  description,
  action,
  variant = 'neutral',
  className,
}: SettingsActionAlertProps) => (
  <Alert variant={variant} className={cn(classes.root, className)}>
    <div className={classes.row}>
      <div className={classes.text}>
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{description}</AlertDescription>
      </div>

      {action}
    </div>
  </Alert>
);
