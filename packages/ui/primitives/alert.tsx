import type { MantineColor } from '@mantine/core';
import { Alert as MantineAlert, Text } from '@mantine/core';
import * as React from 'react';

import { POSITIVE_COLOR } from '../gravity/base/color';
import { cn } from '../lib/utils';
import classes from './alert.module.css';

type AlertProps = Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> & {
  variant?: 'default' | 'neutral' | 'secondary' | 'destructive' | 'warning' | null;
  padding?: 'tighter' | 'tight' | 'default' | null;
};

// Gravity's note: the tone's tint, compact, words in body color. graffiti's variants are tones.
const Alert = React.forwardRef<HTMLDivElement, AlertProps>(({ className, variant, padding, ...props }, ref) => (
  <MantineAlert
    ref={ref}
    color={COLORS[variant ?? 'default']}
    className={cn(padding === 'tight' && classes.tight, padding === 'tighter' && classes.tighter, className)}
    classNames={{ message: classes.message }}
    {...props}
  />
));

Alert.displayName = 'Alert';

const AlertTitle = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLHeadingElement>>((props, ref) => (
  <Text ref={ref} component="h5" fw={600} size="sm" {...props} />
));

AlertTitle.displayName = 'AlertTitle';

const AlertDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  (props, ref) => <Text ref={ref} component="div" size="sm" {...props} />,
);

AlertDescription.displayName = 'AlertDescription';

export { Alert, AlertDescription, AlertTitle };

const COLORS: Record<NonNullable<AlertProps['variant']>, MantineColor> = {
  default: POSITIVE_COLOR,
  neutral: 'gray',
  secondary: 'blue',
  destructive: 'red',
  warning: 'yellow',
};
