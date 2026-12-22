import { Skeleton as MantineSkeleton } from '@mantine/core';
import type * as React from 'react';

// Gravity's bone and shimmer (`gravity/loading.css`); callers size it with classes.
const Skeleton = (props: React.HTMLAttributes<HTMLDivElement>) => <MantineSkeleton {...props} />;

export { Skeleton };
