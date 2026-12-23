import { Divider, Button } from "@mantine/core";
import type { ReactNode } from "react";

import classes from "./auth-form.module.css";

export type AuthDividerProps = {
  label: ReactNode;
};

export const AuthDivider = ({ label }: AuthDividerProps) => (
  <Divider
    my="xs"
    label={label}
    labelPosition="center"
    classNames={{ label: classes.dividerLabel }}
  />
);

export type AuthProviderButtonProps = {
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  onClick: () => void;
  children: ReactNode;
};

export const AuthProviderButton = ({
  icon,
  disabled,
  loading,
  onClick,
  children,
}: AuthProviderButtonProps) => (
  <Button
    type="button"
    size="md"
    variant="default"
    disabled={disabled}
    loading={loading}
    onClick={onClick}
  >
    {icon}
    {children}
  </Button>
);
