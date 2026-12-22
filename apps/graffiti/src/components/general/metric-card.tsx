import { cn } from '@graffiti/ui/lib/utils';
import { Group } from '@mantine/core';
import type { LucideIcon } from 'lucide-react/dist/lucide-react';

import classes from './metric-card.module.css';

export type CardMetricProps = {
  icon?: LucideIcon;
  title: string;
  value?: string | number;
  className?: string;
  children?: React.ReactNode;
  testId?: string;
};

export const CardMetric = ({ icon: Icon, title, value, className, children, testId }: CardMetricProps) => {
  return (
    <div className={cn(classes.root, className)}>
      <div className={classes.inner}>
        <Group align="flex-start" gap={0} wrap="nowrap">
          {Icon && <Icon size={16} className={classes.icon} />}

          <h3 className={classes.title}>{title}</h3>
        </Group>

        {children || (
          <p className={classes.value} data-testid={testId}>
            {typeof value === 'number' ? value.toLocaleString('en-US') : value}
          </p>
        )}
      </div>
    </div>
  );
};
