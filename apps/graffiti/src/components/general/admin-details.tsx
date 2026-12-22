import { Text } from '@mantine/core';
import type { ReactNode } from 'react';

import classes from './admin-details.module.css';

export type DetailsCardProps = {
  label: ReactNode;
  children: ReactNode;
};

export const DetailsCard = ({ label, children }: DetailsCardProps) => {
  return (
    <div className={classes.card}>
      <Text component="span" c="dimmed" className={classes.cardHeader}>
        {label}
      </Text>
      <div className={classes.cardBody}>{children}</div>
    </div>
  );
};

export const DetailsValue = ({ children }: { children: ReactNode }) => {
  return <div className={`${classes.value} ${classes.mono}`}>{children}</div>;
};
