import { cn } from '@graffiti/ui/lib/utils';
import { Group, Text } from '@mantine/core';
import type { ReactNode } from 'react';

import classes from './admin-details.module.css';

export type DetailsCardProps = {
  label: ReactNode;
  action?: ReactNode;
  children: ReactNode;
};

export const DetailsCard = ({ label, action, children }: DetailsCardProps) => {
  return (
    <div className={classes.card}>
      <Group justify="space-between" gap="sm" wrap="nowrap" className={classes.cardHeader}>
        <Text component="span" c="dimmed">
          {label}
        </Text>
        {action ?? null}
      </Group>
      <div className={classes.cardBody}>{children}</div>
    </div>
  );
};

export type DetailsValueProps = {
  children: ReactNode;
  isMono?: boolean;
  isSelectable?: boolean;
};

export const DetailsValue = ({ children, isMono = true, isSelectable = false }: DetailsValueProps) => {
  return (
    <div className={cn(classes.value, isMono && classes.mono, isSelectable && classes.selectable)}>{children}</div>
  );
};
