import type { ButtonVariant, MantineSize } from "@mantine/core";
import { Button as MantineButton } from "@mantine/core";
import type { ReactNode } from "react";
import { Children, cloneElement, forwardRef, isValidElement } from "react";

import { cn } from "../lib/utils";
import { Slot } from "./slot";

import classes from "./button.module.css";

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link" | "none" | null;
  size?: "default" | "sm" | "lg" | null;

  /** Draws the button's look on its one child, such as a `Link`, instead of a `<button>`. */
  asChild?: boolean;

  /**
   * Will display the loading spinner and disable the button.
   */
  loading?: boolean;
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant, size, asChild = false, loading, type, className, children, ...props }, ref) => {
    const look = VARIANTS[variant ?? "default"];

    const shared = {
      variant: look.variant,
      color: look.color,
      size: SIZES[size ?? "default"],
      unstyled: variant === "none",
      loading: loading === true,
      className: cn(classes.root, className),
    };

    if (asChild) {
      const child = Children.only(children);

      if (!isValidElement<{ children?: ReactNode }>(child)) {
        return null;
      }

      return (
        <MantineButton
          {...shared}
          {...props}
          renderRoot={({ children: inner, ...rootProps }: React.HTMLAttributes<HTMLElement>) => (
            <Slot {...rootProps}>{cloneElement(child, undefined, inner)}</Slot>
          )}
        >
          {child.props.children}
        </MantineButton>
      );
    }

    return (
      <MantineButton
        {...shared}
        {...props}
        ref={ref}
        // Native buttons default to submit; keep that default for forms that rely on it.
        type={type === "button" ? "button" : type === "reset" ? "reset" : "submit"}
      >
        {children}
      </MantineButton>
    );
  },
);

Button.displayName = "Button";

export { Button };

// graffiti's variants in Gravity's terms: its accent for the main action, `default` (the bordered
// neutral) for the rest, `subtle` for the quiet ones.
const VARIANTS: Record<
  NonNullable<ButtonProps["variant"]>,
  { variant: ButtonVariant; color?: string }
> = {
  default: { variant: "filled" },
  destructive: { variant: "filled", color: "red" },
  outline: { variant: "default" },
  secondary: { variant: "default" },
  ghost: { variant: "subtle", color: "gray" },
  link: { variant: "transparent" },
  none: { variant: "transparent" },
};

// Gravity's controls are a step denser than graffiti's were: its pages mostly use `xs` and `sm`.
const SIZES: Record<NonNullable<ButtonProps["size"]>, MantineSize> = {
  default: "sm",
  sm: "xs",
  lg: "md",
};
