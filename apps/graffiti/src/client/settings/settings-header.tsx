import { cn } from "@graffiti/ui/lib/utils";
import { Divider, Text, Title } from "@mantine/core";
import type React from "react";

import classes from "./settings-header.module.css";

export type SettingsHeaderProps = {
  title: string | React.ReactNode;

  /**
   * Shown beside the title, e.g. a status. Kept outside the heading so it isn't part of its
   * accessible name.
   */
  badge?: React.ReactNode;
  subtitle: string | React.ReactNode;
  hideDivider?: boolean;
  children?: React.ReactNode;
  className?: string;
};

export const SettingsHeader = ({
  children,
  title,
  badge,
  subtitle,
  className,
  hideDivider,
}: SettingsHeaderProps) => {
  const heading = (
    <Title order={2} className={classes.title}>
      {title}
    </Title>
  );

  return (
    <>
      <div className={cn(classes.root, className)}>
        <div className={classes.text}>
          {badge ? (
            <div className={classes.titleRow}>
              {heading}
              {badge}
            </div>
          ) : (
            heading
          )}

          <Text size="sm" c="dimmed" className={classes.subtitle}>
            {subtitle}
          </Text>
        </div>

        {children}
      </div>

      {!hideDivider && <Divider mb="md" />}
    </>
  );
};
