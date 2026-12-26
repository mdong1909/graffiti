import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Divider } from "@mantine/core";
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
  loadingLabel?: string;
  onClick: () => void;
  children: ReactNode;
};

export const AuthProviderButton = ({
  icon,
  disabled,
  loading,
  loadingLabel,
  onClick,
  children,
}: AuthProviderButtonProps) => (
  <LoadingButton
    type="button"
    size="md"
    variant="default"
    disabled={disabled}
    loading={loading}
    loadingLabel={loadingLabel}
    onClick={onClick}
  >
    {icon}
    {children}
  </LoadingButton>
);
