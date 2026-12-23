import { Group } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import classes from "./metric-card.module.css";

export type CardMetricProps = {
  icon?: Icon;
  title: string;
  value?: string | number;
  className?: string;
  children?: React.ReactNode;
  testId?: string;
};

export const CardMetric = ({
  icon: Icon,
  title,
  value,
  className,
  children,
  testId,
}: CardMetricProps) => {
  return (
    <div className={clsx(classes.root, className)}>
      <div className={classes.inner}>
        <Group align="flex-start" gap={0} wrap="nowrap">
          {Icon && <Icon size={16} className={classes.icon} />}

          <h3 className={classes.title}>{title}</h3>
        </Group>

        {children || (
          <p className={classes.value} data-testid={testId}>
            {typeof value === "number" ? value.toLocaleString("en-US") : value}
          </p>
        )}
      </div>
    </div>
  );
};
