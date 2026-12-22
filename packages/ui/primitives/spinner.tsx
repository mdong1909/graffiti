import { Center, Loader } from "@mantine/core";
import * as React from "react";

type SpinnerProps = {
  size?: "default" | "sm" | "lg";
  className?: string;
};

// Gravity's orbit loader (`gravity/app-theme.ts`).
const Spinner = ({ size = "default", className }: SpinnerProps) => (
  <Loader size={SIZES[size]} color="dimmed" className={className} />
);

type SpinnerBoxProps = React.HTMLAttributes<HTMLDivElement> & {
  spinnerProps?: SpinnerProps;
};

const SpinnerBox = React.forwardRef<HTMLDivElement, SpinnerBoxProps>(
  ({ spinnerProps, ...props }, ref) => (
    <Center ref={ref} {...props}>
      <Spinner {...spinnerProps} />
    </Center>
  ),
);

SpinnerBox.displayName = "SpinnerBox";

export { Spinner, SpinnerBox };

const SIZES = {
  default: 24,
  sm: 16,
  lg: 32,
} as const;
